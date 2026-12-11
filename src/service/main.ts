import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createServiceHost, readServiceScheduleRequest } from "@openchamber/sdk";

import {
  actOnPending,
  applyTick,
  emptyState,
  ensureRuleNextDue,
  instructionsText,
  parseSnoozeOption,
  validateExpansion,
} from "../core/engine.ts";
import type { MateSettings, MateState, TimerEntry } from "../core/types.ts";
import { MateStore, type StoredMate } from "./store.ts";

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const DAYLOG_RESPONSE_LIMIT = 300;

export type MateHostApi = {
  emit: (topic: string, data?: { count: number }) => Promise<unknown>;
  setInstructions: (directory: string | null, text: string) => Promise<unknown>;
};

export interface MateServiceOptions {
  store: MateStore;
  token?: string | null;
  hostApi?: MateHostApi | null;
  now?: () => number;
  port?: number;
}

export type MateService = {
  readonly url: string;
  start(): Promise<void>;
  stop(): Promise<void>;
};

function writeJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new Error("request body too large");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function parseJsonBody(text: string): Record<string, unknown> {
  if (!text.trim()) return {};
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("body must be a JSON object");
  }
  return parsed as Record<string, unknown>;
}

function responseState(state: MateState): MateState {
  return { ...state, dayLog: state.dayLog.slice(-DAYLOG_RESPONSE_LIMIT) };
}

interface TxContext {
  state: MateState;
  settings: MateSettings | null;
}

export function createMateService(options: MateServiceOptions): MateService {
  const store = options.store;
  const token = options.token ?? null;
  const hostApi: MateHostApi | null = options.hostApi ?? null;
  const nowFn = options.now ?? Date.now;
  let server: Server | undefined;
  let port = options.port ?? 0;

  async function transact<R>(
    fn: (ctx: TxContext) => R | Promise<R>,
  ): Promise<{ result: R; stored: StoredMate }> {
    const stored = await store.load();
    const ctx: TxContext = { state: stored.state, settings: stored.settings };
    const result = await fn(ctx);
    await store.save(ctx.state, ctx.settings);
    return { result, stored: { state: ctx.state, settings: ctx.settings } };
  }

  async function emitPending(): Promise<void> {
    if (!hostApi) return;
    try {
      const { state } = await store.load();
      await hostApi.emit("mate:pending", { count: state.pending.length });
    } catch {
      // Frames recover by reading state on open; emit is best-effort.
    }
  }

  async function pushInstructions(): Promise<void> {
    if (!hostApi) return;
    try {
      const { state } = await store.load();
      await hostApi.setInstructions(null, instructionsText(state.expansions));
    } catch {
      // Instructions need the instructions contribution; panel still works.
    }
  }

  async function doTick(at: number): Promise<MateState> {
    const { stored } = await transact((ctx) => {
      if (!ctx.settings) return 0;
      const result = applyTick(ctx.state, ctx.settings, at);
      ctx.state = result.state;
      return result.fired.length;
    });
    await emitPending();
    return responseState(stored.state);
  }

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (token && request.headers.authorization !== `Bearer ${token}`) {
      writeJson(response, 401, { code: "UNAUTHORIZED", message: "Unauthorized" });
      return;
    }
    const method = request.method ?? "GET";
    const pathname = (request.url ?? "/").split("?")[0] ?? "/";

    if (method === "GET" && pathname === "/health") {
      writeJson(response, 200, { status: "ok" });
      return;
    }

    if (method === "POST" && pathname === "/schedule") {
      const body = await readBody(request);
      const schedule = readServiceScheduleRequest(body);
      if (!schedule) {
        writeJson(response, 400, { code: "BAD_SCHEDULE", message: "Bad schedule request" });
        return;
      }
      await doTick(schedule.at);
      writeJson(response, 200, { status: "ok" });
      return;
    }

    if (method === "GET" && pathname === "/state") {
      const { state, settings } = await store.load();
      writeJson(response, 200, { state: responseState(state), settings });
      return;
    }

    if (method === "POST" && pathname === "/settings") {
      const body = parseJsonBody(await readBody(request));
      const settings = body["settings"] as MateSettings | undefined;
      if (!settings || typeof settings !== "object" || !settings.categories || !settings.intervals) {
        writeJson(response, 400, { code: "BAD_SETTINGS", message: "Missing settings" });
        return;
      }
      const { stored } = await transact((ctx) => {
        ctx.settings = settings;
        ctx.state = ensureRuleNextDue(ctx.state, settings, nowFn());
      });
      writeJson(response, 200, responseState(stored.state));
      return;
    }

    if (method === "POST" && pathname === "/tick") {
      const body = parseJsonBody(method === "POST" ? await readBody(request) : "");
      const at = typeof body["now"] === "number" ? body["now"] : nowFn();
      writeJson(response, 200, await doTick(at));
      return;
    }

    if (method === "POST" && pathname === "/items") {
      const body = parseJsonBody(await readBody(request));
      const text = typeof body["text"] === "string" ? body["text"].trim() : "";
      if (text.length < 1 || text.length > 500) {
        writeJson(response, 400, { code: "BAD_ITEM", message: "Item text must be 1-500 chars" });
        return;
      }
      const now = nowFn();
      const item = {
        id: randomUUID(),
        text,
        createdAt: now,
        intervalMin: 30,
        nextDueAt: now + 30 * 60_000,
        snoozedUntil: null,
        status: "pending" as const,
        quick: body["quick"] === true,
      };
      await transact((ctx) => {
        ctx.state.items.push(item);
        ctx.state.dayLog.push({
          id: `log-${now}-${ctx.state.dayLog.length}`,
          ts: now,
          type: "item-created",
          text,
        });
      });
      writeJson(response, 201, item);
      return;
    }

    if (method === "POST" && pathname === "/items/action") {
      const body = parseJsonBody(await readBody(request));
      const id = String(body["id"] ?? "");
      const action = String(body["action"] ?? "");
      const now = nowFn();
      const { stored } = await transact((ctx) => {
        const item = ctx.state.items.find((i) => i.id === id);
        if (!item) return;
        if (action === "done") item.status = "done";
        else if (action === "delete") item.status = "deleted";
        else if (action === "edit" && typeof body["text"] === "string") {
          item.text = body["text"].trim().slice(0, 500);
        } else if (action === "snooze") {
          const parsed = parseSnoozeOption(String(body["snoozeOption"] ?? "10m"), now);
          if (parsed) item.snoozedUntil = parsed.until;
        }
        if (action === "done" || action === "delete" || action === "snooze") {
          ctx.state.pending = ctx.state.pending.filter((p) => p.refId !== `item:${id}`);
        }
        ctx.state.dayLog.push({
          id: `log-${now}-${ctx.state.dayLog.length}`,
          ts: now,
          type: `item-${action}`,
          text: item.text,
        });
      });
      writeJson(response, 200, responseState(stored.state));
      return;
    }

    if (method === "POST" && pathname === "/pending/action") {
      const body = parseJsonBody(await readBody(request));
      const pendingId = String(body["pendingId"] ?? "");
      const action = body["action"];
      if (action !== "done" && action !== "dismiss" && action !== "snooze") {
        writeJson(response, 400, { code: "BAD_ACTION", message: "Unknown pending action" });
        return;
      }
      const now = nowFn();
      let snoozeMs: number | "indefinite" | null = null;
      if (action === "snooze") {
        const parsed = parseSnoozeOption(String(body["snoozeOption"] ?? "10m"), now);
        if (!parsed) {
          writeJson(response, 400, { code: "BAD_SNOOZE", message: "Unknown snooze option" });
          return;
        }
        snoozeMs = parsed.until === "indefinite" ? "indefinite" : parsed.until - now;
      }
      const { stored } = await transact((ctx) => {
        ctx.state = actOnPending(ctx.state, pendingId, action, now, snoozeMs);
      });
      await emitPending();
      writeJson(response, 200, responseState(stored.state));
      return;
    }

    if (method === "POST" && pathname === "/timers") {
      const body = parseJsonBody(await readBody(request));
      const label = typeof body["label"] === "string" ? body["label"].trim().slice(0, 200) : "";
      const kind = body["kind"] === "event" ? "event" : "timer";
      if (!label) {
        writeJson(response, 400, { code: "BAD_TIMER", message: "Timer label required" });
        return;
      }
      const now = nowFn();
      let endsAt: number;
      if (kind === "event") {
        endsAt = typeof body["eventAt"] === "number" ? body["eventAt"] : now;
      } else {
        const minutes = typeof body["minutes"] === "number" ? body["minutes"] : 5;
        endsAt = now + Math.max(1, Math.min(minutes, 24 * 60)) * 60_000;
      }
      const timer: TimerEntry = {
        id: randomUUID(),
        label,
        kind,
        createdAt: now,
        endsAt,
        status: "active",
        followUpMinutes:
          typeof body["followUpMinutes"] === "number" ? body["followUpMinutes"] : null,
        fired15: false,
        fired5: false,
      };
      await transact((ctx) => {
        ctx.state.timers.push(timer);
      });
      writeJson(response, 201, timer);
      return;
    }

    if (method === "POST" && pathname === "/timers/action") {
      const body = parseJsonBody(await readBody(request));
      const id = String(body["id"] ?? "");
      const now = nowFn();
      const { stored } = await transact((ctx) => {
        const timer = ctx.state.timers.find((t) => t.id === id);
        if (timer && body["action"] === "cancel") {
          timer.status = "cancelled";
          ctx.state.pending = ctx.state.pending.filter(
            (p) => !p.refId.startsWith(`timer:${id}`),
          );
          ctx.state.dayLog.push({
            id: `log-${now}-${ctx.state.dayLog.length}`,
            ts: now,
            type: "timer-cancelled",
            text: timer.label,
          });
        }
      });
      writeJson(response, 200, responseState(stored.state));
      return;
    }

    if (method === "POST" && pathname === "/log") {
      const body = parseJsonBody(await readBody(request));
      const events = Array.isArray(body["events"]) ? body["events"] : [];
      const now = nowFn();
      await transact((ctx) => {
        for (const raw of events) {
          if (!raw || typeof raw !== "object") continue;
          const e = raw as Record<string, unknown>;
          const type = typeof e["type"] === "string" ? e["type"].slice(0, 60) : "event";
          const text = typeof e["text"] === "string" ? e["text"].slice(0, 2000) : "";
          ctx.state.dayLog.push({
            id: `log-${now}-${ctx.state.dayLog.length}`,
            ts: now,
            type,
            text,
          });
        }
        if (ctx.state.dayLog.length > 5000) {
          ctx.state.dayLog.splice(0, ctx.state.dayLog.length - 5000);
        }
      });
      writeJson(response, 200, { ok: true });
      return;
    }

    if (method === "POST" && pathname === "/expansions") {
      const body = parseJsonBody(await readBody(request));
      const result = validateExpansion(body["expansion"]);
      if (!result.ok) {
        writeJson(response, 400, { code: "BAD_EXPANSION", reasons: result.reasons });
        return;
      }
      await transact((ctx) => {
        const existing = ctx.state.expansions.findIndex((e) => e.id === result.expansion.id);
        if (existing >= 0) ctx.state.expansions[existing] = result.expansion;
        else ctx.state.expansions.push(result.expansion);
      });
      await pushInstructions();
      writeJson(response, 201, result.expansion);
      return;
    }

    if (method === "POST" && pathname === "/expansions/action") {
      const body = parseJsonBody(await readBody(request));
      const id = String(body["id"] ?? "");
      const action = String(body["action"] ?? "");
      const { stored } = await transact((ctx) => {
        if (action === "delete") {
          ctx.state.expansions = ctx.state.expansions.filter((e) => e.id !== id);
          return;
        }
        const exp = ctx.state.expansions.find((e) => e.id === id);
        if (exp) exp.enabled = action === "enable";
      });
      await pushInstructions();
      writeJson(response, 200, stored.state.expansions);
      return;
    }

    if (method === "POST" && pathname === "/pinned") {
      const body = parseJsonBody(await readBody(request));
      const goal =
        typeof body["goal"] === "string" && body["goal"].trim()
          ? body["goal"].trim().slice(0, 200)
          : null;
      const { stored } = await transact((ctx) => {
        ctx.state.pinnedGoal = goal;
      });
      writeJson(response, 200, responseState(stored.state));
      return;
    }

    if (method === "POST" && pathname === "/erase") {
      await transact((ctx) => {
        ctx.state = emptyState();
        ctx.settings = null;
      });
      if (hostApi) {
        try {
          await hostApi.setInstructions(null, "");
        } catch {
          // Best-effort cleanup.
        }
      }
      writeJson(response, 200, responseState(emptyState()));
      return;
    }

    writeJson(response, 404, { code: "NOT_FOUND", message: "Not found" });
  }

  return {
    get url() {
      return `http://127.0.0.1:${port}`;
    },
    async start() {
      if (server) return;
      server = createServer((request, response) => {
        handle(request, response).catch((error: unknown) => {
          const message = error instanceof Error ? error.message : "service error";
          if (!response.headersSent) {
            writeJson(response, 500, { code: "SERVICE_ERROR", message });
          } else {
            response.end();
          }
        });
      });
      await new Promise<void>((resolve, reject) => {
        server?.once("error", reject);
        server?.listen(port, "127.0.0.1", () => {
          const address = server?.address();
          if (address && typeof address === "object") port = address.port;
          resolve();
        });
      });
      await pushInstructions();
    },
    async stop() {
      if (!server) return;
      const active = server;
      server = undefined;
      await new Promise<void>((resolve, reject) => {
        active.close((error) => (error ? reject(error) : resolve()));
      });
    },
  };
}

const entrypoint = process.argv[1];
if (entrypoint && fileURLToPath(import.meta.url) === entrypoint) {
  const dataDir =
    process.env["OPENCHAMBER_SERVICE_DATA_DIR"] ??
    path.join(tmpdir(), "chamber-mate-service-data");
  const rawPort = process.env["OPENCHAMBER_SERVICE_PORT"];
  const parsedPort = rawPort ? Number(rawPort) : 0;
  let hostApi: MateHostApi | null = null;
  if (process.env["OPENCHAMBER_HOST_CALLBACK_URL"]) {
    try {
      hostApi = createServiceHost({ env: process.env });
    } catch {
      hostApi = null;
    }
  }
  const service = createMateService({
    store: new MateStore(dataDir),
    token: process.env["OPENCHAMBER_SERVICE_TOKEN"] ?? null,
    hostApi,
    port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 0,
  });
  service.start().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Unable to start Chamber Mate service");
    process.exitCode = 1;
  });
}
