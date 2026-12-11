import { randomUUID, timingSafeEqual } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  createServiceHost,
  readServiceScheduleRequest,
} from "@openchamber/sdk";

import {
  actOnPending,
  applyTick,
  emptyState,
  ensureRuleNextDue,
  instructionsText,
  parseSnoozeOption,
  validateExpansion,
  validateSettings,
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

function writeJson(
  response: ServerResponse,
  status: number,
  body: unknown
): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

function httpError(
  status: number,
  message: string
): Error & { status: number } {
  const error = new Error(message) as Error & { status: number };
  error.status = status;
  return error;
}

export function isAuthorized(
  header: string | undefined,
  token: string | null
): boolean {
  if (!token) return true;
  if (!header) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${token}`);
  if (given.length !== expected.length) return false;
  return timingSafeEqual(given, expected);
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw httpError(413, "request body too large");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function parseJsonBody(text: string): Record<string, unknown> {
  if (!text.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw httpError(400, "invalid JSON body");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw httpError(400, "body must be a JSON object");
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

  let txChain: Promise<unknown> = Promise.resolve();

  function transact<R>(
    fn: (ctx: TxContext) => R | Promise<R>
  ): Promise<{ result: R; stored: StoredMate }> {
    const run = txChain.then(async () => {
      const stored = await store.load();
      const ctx: TxContext = { state: stored.state, settings: stored.settings };
      const result = await fn(ctx);
      await store.save(ctx.state, ctx.settings);
      return { result, stored: { state: ctx.state, settings: ctx.settings } };
    });
    txChain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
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

  async function doTick(
    at: number
  ): Promise<{ state: MateState; fired: number }> {
    const { result: fired, stored } = await transact((ctx) => {
      if (!ctx.settings) return 0;
      const result = applyTick(ctx.state, ctx.settings, at);
      ctx.state = result.state;
      return result.fired.length;
    });
    return { state: responseState(stored.state), fired };
  }

  async function handle(
    request: IncomingMessage,
    response: ServerResponse
  ): Promise<void> {
    if (!isAuthorized(request.headers.authorization, token)) {
      writeJson(response, 401, {
        code: "UNAUTHORIZED",
        message: "Unauthorized",
      });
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
        writeJson(response, 400, {
          code: "BAD_SCHEDULE",
          message: "Bad schedule request",
        });
        return;
      }
      const ticked = await doTick(schedule.at);
      // Answer inside the 10s schedule contract first; emit after.
      writeJson(response, 200, { status: "ok" });
      if (ticked.fired > 0) void emitPending();
      return;
    }

    if (method === "GET" && pathname === "/state") {
      const { state, settings } = await store.load();
      writeJson(response, 200, {
        state: responseState(state),
        settings,
        warning: store.warning,
      });
      return;
    }

    if (method === "GET" && pathname === "/export") {
      const { state, settings } = await store.load();
      writeJson(response, 200, { state, settings, warning: store.warning });
      return;
    }

    if (method === "POST" && pathname === "/settings") {
      const body = parseJsonBody(await readBody(request));
      const validated = validateSettings(body["settings"]);
      if (!validated.ok) {
        writeJson(response, 400, {
          code: "BAD_SETTINGS",
          reasons: validated.reasons,
        });
        return;
      }
      const settings = validated.settings;
      const { stored } = await transact((ctx) => {
        ctx.settings = settings;
        ctx.state = ensureRuleNextDue(ctx.state, settings, nowFn());
      });
      writeJson(response, 200, responseState(stored.state));
      return;
    }

    if (method === "POST" && pathname === "/tick") {
      const body = parseJsonBody(await readBody(request));
      const now = nowFn();
      const at = body["now"] === undefined ? now : body["now"];
      if (
        typeof at !== "number" ||
        !Number.isFinite(at) ||
        Math.abs(at - now) > 24 * 3600_000
      ) {
        writeJson(response, 400, {
          code: "BAD_TICK",
          message: "tick now out of range",
        });
        return;
      }
      const ticked = await doTick(at);
      writeJson(response, 200, ticked.state);
      if (ticked.fired > 0) void emitPending();
      return;
    }

    if (method === "POST" && pathname === "/items") {
      const body = parseJsonBody(await readBody(request));
      const text = typeof body["text"] === "string" ? body["text"].trim() : "";
      if (text.length < 1 || text.length > 500) {
        writeJson(response, 400, {
          code: "BAD_ITEM",
          message: "Item text must be 1-500 chars",
        });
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
          const parsed = parseSnoozeOption(
            String(body["snoozeOption"] ?? "10m"),
            now
          );
          if (parsed) item.snoozedUntil = parsed.until;
        }
        if (action === "done" || action === "delete" || action === "snooze") {
          ctx.state.pending = ctx.state.pending.filter(
            (p) => p.refId !== `item:${id}`
          );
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
        writeJson(response, 400, {
          code: "BAD_ACTION",
          message: "Unknown pending action",
        });
        return;
      }
      const now = nowFn();
      let snoozeMs: number | "indefinite" | null = null;
      if (action === "snooze") {
        const parsed = parseSnoozeOption(
          String(body["snoozeOption"] ?? "10m"),
          now
        );
        if (!parsed) {
          writeJson(response, 400, {
            code: "BAD_SNOOZE",
            message: "Unknown snooze option",
          });
          return;
        }
        snoozeMs =
          parsed.until === "indefinite" ? "indefinite" : parsed.until - now;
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
      const label =
        typeof body["label"] === "string"
          ? body["label"].trim().slice(0, 200)
          : "";
      const kind = body["kind"] === "event" ? "event" : "timer";
      if (!label) {
        writeJson(response, 400, {
          code: "BAD_TIMER",
          message: "Timer label required",
        });
        return;
      }
      const now = nowFn();
      const followUpRaw = body["followUpMinutes"];
      if (
        followUpRaw !== undefined &&
        followUpRaw !== null &&
        (typeof followUpRaw !== "number" ||
          !Number.isFinite(followUpRaw) ||
          followUpRaw < 0 ||
          followUpRaw > 1440)
      ) {
        writeJson(response, 400, {
          code: "BAD_TIMER",
          message: "followUpMinutes out of range",
        });
        return;
      }
      let endsAt: number;
      if (kind === "event") {
        if (
          typeof body["eventAt"] !== "number" ||
          !Number.isFinite(body["eventAt"])
        ) {
          writeJson(response, 400, {
            code: "BAD_TIMER",
            message: "eventAt must be a finite timestamp",
          });
          return;
        }
        endsAt = body["eventAt"];
      } else {
        const minutes = body["minutes"];
        if (
          typeof minutes !== "number" ||
          !Number.isFinite(minutes) ||
          minutes < 1 ||
          minutes > 1440
        ) {
          writeJson(response, 400, {
            code: "BAD_TIMER",
            message: "minutes must be 1-1440",
          });
          return;
        }
        endsAt = now + minutes * 60_000;
      }
      const timer: TimerEntry = {
        id: randomUUID(),
        label,
        kind,
        createdAt: now,
        endsAt,
        status: "active",
        followUpMinutes: typeof followUpRaw === "number" ? followUpRaw : null,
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
            (p) => !p.refId.startsWith(`timer:${id}`)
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
          const type =
            typeof e["type"] === "string" ? e["type"].slice(0, 60) : "event";
          const text =
            typeof e["text"] === "string" ? e["text"].slice(0, 2000) : "";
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
        writeJson(response, 400, {
          code: "BAD_EXPANSION",
          reasons: result.reasons,
        });
        return;
      }
      await transact((ctx) => {
        const existing = ctx.state.expansions.findIndex(
          (e) => e.id === result.expansion.id
        );
        if (existing >= 0) ctx.state.expansions[existing] = result.expansion;
        else ctx.state.expansions.push(result.expansion);
      });
      await pushInstructions();
      writeJson(response, 201, result.expansion);
      return;
    }

    if (method === "POST" && pathname === "/expansions/run") {
      const body = parseJsonBody(await readBody(request));
      const id = String(body["id"] ?? "");
      const now = nowFn();
      let found = false;
      const { stored } = await transact((ctx) => {
        const exp = ctx.state.expansions.find((e) => e.id === id);
        if (!exp) return;
        found = true;
        const refId = `expansion:${exp.id}`;
        if (!ctx.state.pending.some((p) => p.refId === refId)) {
          ctx.state.pending.push({
            id: `${refId}@${now}`,
            kind: "expansion",
            refId,
            text: exp.message,
            cue: exp.cue,
            firedAt: now,
            actions: [...exp.actions],
          });
          ctx.state.dayLog.push({
            id: `log-${now}-${ctx.state.dayLog.length}`,
            ts: now,
            type: "fired",
            text: exp.message,
          });
        }
      });
      if (!found) {
        writeJson(response, 404, {
          code: "NOT_FOUND",
          message: "Expansion not found",
        });
        return;
      }
      writeJson(response, 200, responseState(stored.state));
      void emitPending();
      return;
    }

    if (method === "POST" && pathname === "/expansions/action") {
      const body = parseJsonBody(await readBody(request));
      const id = String(body["id"] ?? "");
      const action = String(body["action"] ?? "");
      if (action !== "enable" && action !== "disable" && action !== "delete") {
        writeJson(response, 400, {
          code: "BAD_ACTION",
          message: "Unknown expansion action",
        });
        return;
      }
      const { stored } = await transact((ctx) => {
        if (action === "delete") {
          ctx.state.expansions = ctx.state.expansions.filter(
            (e) => e.id !== id
          );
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
          const status =
            error && typeof error === "object" && "status" in error
              ? Number((error as { status: unknown }).status)
              : 500;
          const safeStatus =
            Number.isInteger(status) && status >= 400 && status < 500
              ? status
              : 500;
          const message =
            error instanceof Error ? error.message : "service error";
          if (!response.headersSent) {
            writeJson(response, safeStatus, {
              code:
                safeStatus === 413
                  ? "PAYLOAD_TOO_LARGE"
                  : safeStatus === 400
                    ? "BAD_REQUEST"
                    : "SERVICE_ERROR",
              message,
            });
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
  const token = process.env["OPENCHAMBER_SERVICE_TOKEN"];
  if (!token) {
    console.error(
      "OPENCHAMBER_SERVICE_TOKEN is required; refusing to start an unauthenticated Chamber Mate service"
    );
    process.exitCode = 1;
  } else {
    const service = createMateService({
      store: new MateStore(dataDir),
      token,
      hostApi,
      port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 0,
    });
    service.start().catch((error: unknown) => {
      console.error(
        error instanceof Error
          ? error.message
          : "Unable to start Chamber Mate service"
      );
      process.exitCode = 1;
    });
  }
}
