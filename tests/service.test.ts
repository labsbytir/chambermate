import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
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

      const pendingId = ticked.pending.find((p) => p.refId === `item:${item.id}`)!;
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

      const eraseRes = await fetch(`${base}/erase`, { method: "POST", headers, body: "{}" });
      assert.equal(eraseRes.status, 200);
      const erased = (await eraseRes.json()) as { items: unknown[] };
      assert.equal(erased.items.length, 0);
    } finally {
      await service.stop();
    }
  });
});
