import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import { createMateService } from "../src/service/main.ts";
import { MateStore } from "../src/service/store.ts";
import type { MateSettings } from "../src/core/types.ts";

const NOW = Date.parse("2026-12-11T10:00:00");

function settings(): MateSettings {
  return {
    version: 1,
    exited: false,
    activeStartMin: 540,
    activeEndMin: 1320,
    recapTimeMin: 1290,
    categories: {
      water: true,
      food: false,
      hygiene: false,
      biobreak: false,
      posture: false,
      transitions: false,
      timers: true,
      messages: false,
      medication: false,
      stuckTools: true,
      capture: true,
      dayend: true,
    },
    intervals: { focus: 50, posture: 50, water: 120, biobreak: 120 },
    mealTimesMin: [],
    medicationTimesMin: [],
    sensory: { animation: "gentle", popupIntensity: "fade" },
    voiceRequested: false,
    musicEnabled: true,
    musicVolume: 0.7,
  };
}

describe("MateStore", () => {
  test("defaults when file missing, roundtrips state and settings", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "chambermate-"));
    const store = new MateStore(dir);
    const initial = await store.load();
    assert.equal(initial.settings, null);
    assert.equal(initial.state.items.length, 0);

    initial.state.pinnedGoal = "Finish the report";
    await store.save(initial.state, settings());

    const reloaded = await new MateStore(dir).load();
    assert.equal(reloaded.state.pinnedGoal, "Finish the report");
    assert.equal(reloaded.settings?.activeStartMin, 540);
  });
});

describe("service routes", () => {
  test("health, settings sync, item create, tick, pending action, erase", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "chambermate-svc-"));
    const service = createMateService({
      store: new MateStore(dir),
      token: "test-token",
      hostApi: null,
      now: () => NOW,
    });
    await service.start();
    const base = service.url;
    const headers = {
      authorization: "Bearer test-token",
      "content-type": "application/json",
    };
    try {
      const health = await fetch(`${base}/health`, { headers });
      assert.equal(health.status, 200);

      const unauthorized = await fetch(`${base}/state`);
      assert.equal(unauthorized.status, 401);

      const settingsRes = await fetch(`${base}/settings`, {
        method: "POST",
        headers,
        body: JSON.stringify({ settings: settings() }),
      });
      assert.equal(settingsRes.status, 200);

      const itemRes = await fetch(`${base}/items`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: "Reply to Sam", quick: true }),
      });
      assert.equal(itemRes.status, 201);
      const item = (await itemRes.json()) as { id: string; nextDueAt: number };
      assert.ok(item.id.length > 0);
      assert.equal(item.nextDueAt, NOW + 30 * 60_000);

      const tickRes = await fetch(`${base}/tick`, {
        method: "POST",
        headers,
        body: JSON.stringify({ now: NOW + 31 * 60_000 }),
      });
      assert.equal(tickRes.status, 200);
      const ticked = (await tickRes.json()) as {
        pending: { id: string; refId: string }[];
      };
      assert.ok(ticked.pending.some((p) => p.refId === `item:${item.id}`));

      const pendingId = ticked.pending.find(
        (p) => p.refId === `item:${item.id}`
      )!;
      const actRes = await fetch(`${base}/pending/action`, {
        method: "POST",
        headers,
        body: JSON.stringify({ pendingId: pendingId.id, action: "done" }),
      });
      assert.equal(actRes.status, 200);
      const after = (await actRes.json()) as {
        pending: unknown[];
        items: { status: string }[];
      };
      assert.equal(after.pending.length, 0);
      assert.equal(after.items[0]!.status, "done");

      const eraseRes = await fetch(`${base}/erase`, {
        method: "POST",
        headers,
        body: "{}",
      });
      assert.equal(eraseRes.status, 200);
      const erased = (await eraseRes.json()) as { items: unknown[] };
      assert.equal(erased.items.length, 0);
    } finally {
      await service.stop();
    }
  });

  test("concurrent item creates are all preserved", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "chambermate-mutex-"));
    const service = createMateService({
      store: new MateStore(dir),
      token: "t",
      hostApi: null,
      now: () => NOW,
    });
    await service.start();
    const headers = {
      authorization: "Bearer t",
      "content-type": "application/json",
    };
    try {
      await fetch(`${service.url}/settings`, {
        method: "POST",
        headers,
        body: JSON.stringify({ settings: settings() }),
      });
      await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          fetch(`${service.url}/items`, {
            method: "POST",
            headers,
            body: JSON.stringify({ text: `Item ${i}` }),
          })
        )
      );
      const state = (await (
        await fetch(`${service.url}/state`, { headers })
      ).json()) as { state: { items: unknown[] } };
      assert.equal(state.state.items.length, 8);
    } finally {
      await service.stop();
    }
  });

  test("tick emits only when something fired; schedule answers before slow emit", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "chambermate-emit-"));
    let emits = 0;
    const service = createMateService({
      store: new MateStore(dir),
      token: "t",
      hostApi: {
        emit: async () => {
          emits++;
          await new Promise((r) => setTimeout(r, 1500));
          return { delivered: true };
        },
        setInstructions: async () => ({ saved: true }),
      },
      now: () => NOW,
    });
    await service.start();
    const headers = {
      authorization: "Bearer t",
      "content-type": "application/json",
    };
    try {
      await fetch(`${service.url}/settings`, {
        method: "POST",
        headers,
        body: JSON.stringify({ settings: settings() }),
      });
      const idleTick = await fetch(`${service.url}/tick`, {
        method: "POST",
        headers,
        body: JSON.stringify({ now: NOW }),
      });
      assert.equal(idleTick.status, 200);
      await new Promise((r) => setTimeout(r, 100));
      assert.equal(emits, 0);

      const start = Date.now();
      const schedule = await fetch(`${service.url}/schedule`, {
        method: "POST",
        headers,
        body: JSON.stringify({ v: 1, requestId: "r1", id: "tick", at: NOW }),
      });
      assert.equal(schedule.status, 200);
      assert.ok(
        Date.now() - start < 1000,
        "schedule must answer before slow emit"
      );

      const badSchedule = await fetch(`${service.url}/schedule`, {
        method: "POST",
        headers,
        body: "{}",
      });
      assert.equal(badSchedule.status, 400);
    } finally {
      await service.stop();
    }
  });

  test("validation: bad timer minutes, far-future tick, partial settings normalize", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "chambermate-valid-"));
    const service = createMateService({
      store: new MateStore(dir),
      token: "t",
      hostApi: null,
      now: () => NOW,
    });
    await service.start();
    const headers = {
      authorization: "Bearer t",
      "content-type": "application/json",
    };
    try {
      const badTimer = await fetch(`${service.url}/timers`, {
        method: "POST",
        headers,
        body: JSON.stringify({ label: "X", kind: "timer", minutes: "soon" }),
      });
      assert.equal(badTimer.status, 400);

      const badTick = await fetch(`${service.url}/tick`, {
        method: "POST",
        headers,
        body: JSON.stringify({ now: NOW + 10 * 24 * 3600_000 }),
      });
      assert.equal(badTick.status, 400);

      const partial = await fetch(`${service.url}/settings`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          settings: { categories: { water: true }, intervals: {} },
        }),
      });
      assert.equal(partial.status, 200);
      const tick = await fetch(`${service.url}/tick`, {
        method: "POST",
        headers,
        body: JSON.stringify({ now: NOW }),
      });
      assert.equal(tick.status, 200);
    } finally {
      await service.stop();
    }
  });

  test("export returns full day log; expansion run adds pending", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "chambermate-export-"));
    const service = createMateService({
      store: new MateStore(dir),
      token: "t",
      hostApi: null,
      now: () => NOW,
    });
    await service.start();
    const headers = {
      authorization: "Bearer t",
      "content-type": "application/json",
    };
    try {
      const events = Array.from({ length: 305 }, (_, i) => ({
        type: "fired",
        text: `e${i}`,
      }));
      await fetch(`${service.url}/log`, {
        method: "POST",
        headers,
        body: JSON.stringify({ events }),
      });
      const exported = (await (
        await fetch(`${service.url}/export`, { headers })
      ).json()) as { state: { dayLog: unknown[] } };
      assert.equal(exported.state.dayLog.length, 305);
      const sliced = (await (
        await fetch(`${service.url}/state`, { headers })
      ).json()) as { state: { dayLog: unknown[] } };
      assert.equal(sliced.state.dayLog.length, 300);

      const created = await fetch(`${service.url}/expansions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          expansion: {
            id: "stretch",
            name: "Stretch",
            trigger: { type: "manual" },
            cue: "stretch",
            message: "Roll your shoulders.",
            actions: ["show-pop"],
            enabled: true,
          },
        }),
      });
      assert.equal(created.status, 201);
      const run = await fetch(`${service.url}/expansions/run`, {
        method: "POST",
        headers,
        body: JSON.stringify({ id: "stretch" }),
      });
      assert.equal(run.status, 200);
      const state = (await run.json()) as { pending: { refId: string }[] };
      assert.ok(state.pending.some((p) => p.refId === "expansion:stretch"));
    } finally {
      await service.stop();
    }
  });

  test("corrupt state file is preserved as backup, not silently overwritten", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "chambermate-corrupt-"));
    const store = new MateStore(dir);
    await writeFile(store.file, "{not json!!", "utf8");
    const loaded = await store.load();
    assert.equal(loaded.state.items.length, 0);
    const names = await readdir(dir);
    const backup = names.find((n) => n.includes("corrupt"));
    assert.ok(backup, `expected a corrupt backup file, saw ${names.join(",")}`);
    const preserved = await readFile(path.join(dir, backup!), "utf8");
    assert.equal(preserved, "{not json!!");
  });
});
