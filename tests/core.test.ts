import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { QUIZ_QUESTIONS, RULES } from "../src/core/catalog.ts";
import {
  actOnPending,
  applyTick,
  coinFlip,
  defaultsFromAnswers,
  ensureRuleNextDue,
  fallbackPersona,
  hashSeed,
  instructionsText,
  minutesToTime,
  nextJoke,
  parseExpansionProposal,
  parseRememberIntent,
  parseSnoozeOption,
  parseTimeToMinutes,
  validateExpansion,
  validatePersonaDraft,
} from "../src/core/engine.ts";
import type { MateSettings, MateState } from "../src/core/types.ts";

const NOW = Date.parse("2026-12-11T10:00:00");

function settings(overrides: Partial<MateSettings> = {}): MateSettings {
  return {
    version: 1,
    exited: false,
    activeStartMin: 9 * 60,
    activeEndMin: 22 * 60,
    recapTimeMin: 21 * 60 + 30,
    categories: {
      water: true,
      food: true,
      hygiene: false,
      biobreak: true,
      posture: true,
      transitions: true,
      timers: true,
      messages: true,
      medication: false,
      stuckTools: true,
      capture: true,
      dayend: true,
    },
    intervals: { focus: 50, posture: 50, water: 120, biobreak: 120 },
    mealTimesMin: [8 * 60, 12 * 60 + 30],
    medicationTimesMin: [],
    sensory: { animation: "gentle", popupIntensity: "fade" },
    voiceRequested: false,
    musicEnabled: true,
    musicVolume: 0.7,
    ...overrides,
  };
}

function emptyState(): MateState {
  return {
    version: 1,
    items: [],
    pending: [],
    timers: [],
    expansions: [],
    dayLog: [],
    nextDue: {},
    lastRecapDate: null,
    anchorFired: {},
    pinnedGoal: null,
  };
}

describe("catalog", () => {
  test("quiz has exactly 25 unique questions", () => {
    assert.equal(QUIZ_QUESTIONS.length, 25);
    assert.equal(new Set(QUIZ_QUESTIONS.map((q) => q.id)).size, 25);
  });

  test("interval rules cover focus, water, biobreak, posture", () => {
    const ids = RULES.filter((r) => r.kind === "interval").map((r) => r.id);
    assert.deepEqual(ids.sort(), ["biobreak", "focus", "posture", "water"]);
  });
});

describe("time helpers", () => {
  test("parse and format minutes", () => {
    assert.equal(parseTimeToMinutes("09:30"), 570);
    assert.equal(minutesToTime(570), "09:30");
    assert.equal(parseTimeToMinutes("99:99"), null);
    assert.equal(parseTimeToMinutes("nope"), null);
  });
});

describe("defaultsFromAnswers", () => {
  const answers = {
    ageBand: "adult",
    genderPresentation: "neutral",
    archetype: "guide",
    personality: "warm",
    tone: "gentle",
    humour: "sometimes",
    formality: "friendly",
    dayStart: "09:00",
    dayEnd: "22:00",
    breaks: "regular",
    meals: ["lunch"],
    windDown: "21:30",
    medicationTimes: ["morning"],
    hydrationFood: ["water", "food"],
    bodyBreaks: ["biobreak"],
    transitions: ["focus"],
    chores: ["timers"],
    messagesMeds: ["messages"],
    resetTools: ["stuck"],
    capture: ["braindump"],
    dayend: ["dayend"],
    animation: "gentle",
    voice: "off",
    music: "manual",
    popup: "fade",
  };

  test("maps routine, categories, meds, sensory", () => {
    const s = defaultsFromAnswers(answers);
    assert.equal(s.activeStartMin, 540);
    assert.equal(s.activeEndMin, 1320);
    assert.equal(s.recapTimeMin, 1290);
    assert.equal(s.categories.water, true);
    assert.equal(s.categories.food, true);
    assert.equal(s.categories.biobreak, true);
    assert.equal(s.categories.medication, true);
    assert.deepEqual(s.medicationTimesMin, [540]);
    assert.deepEqual(s.mealTimesMin, [750]);
    assert.equal(s.sensory.animation, "gentle");
    assert.equal(s.voiceRequested, false);
  });

  test("missing answers fall back to safe defaults", () => {
    const s = defaultsFromAnswers({});
    assert.equal(s.activeStartMin, 9 * 60);
    assert.equal(s.categories.water, false);
  });
});

describe("snooze parsing", () => {
  test("durations and indefinite", () => {
    assert.deepEqual(parseSnoozeOption("3h", NOW), {
      until: NOW + 3 * 3600_000,
    });
    assert.deepEqual(parseSnoozeOption("indefinite", NOW), {
      until: "indefinite",
    });
    assert.equal(parseSnoozeOption("foreverish", NOW), null);
  });
});

describe("tick evaluation", () => {
  test("initializes nextDue without firing immediately", () => {
    const state = ensureRuleNextDue(emptyState(), settings(), NOW);
    assert.ok(state.nextDue["rule:water"]! > NOW);
    const fired = applyTick(state, settings(), NOW);
    assert.equal(fired.fired.filter((p) => p.kind === "rule").length, 0);
  });

  test("water fires when due and missed cycles collapse", () => {
    const state = emptyState();
    state.nextDue["rule:water"] = NOW - 3 * 120 * 60_000;
    const { state: next, fired } = applyTick(state, settings(), NOW);
    const water = fired.filter((p) => p.refId === "rule:water");
    assert.equal(water.length, 1);
    assert.ok(next.nextDue["rule:water"]! > NOW);
    assert.ok(next.nextDue["rule:water"]! - NOW <= 120 * 60_000);
  });

  test("no interval firing outside active hours, carries to next active start", () => {
    const state = emptyState();
    state.nextDue["rule:focus"] = NOW - 5000;
    const night = Date.parse("2026-12-11T23:30:00");
    const atNight = applyTick(state, settings(), night);
    assert.equal(
      atNight.fired.filter((p) => p.refId === "rule:focus").length,
      0
    );
    const morning = Date.parse("2026-12-12T09:00:00");
    const resumed = applyTick(atNight.state, settings(), morning);
    assert.ok(resumed.fired.some((p) => p.refId === "rule:focus"));
  });

  test("exited settings fire nothing", () => {
    const state = emptyState();
    state.nextDue["rule:water"] = NOW - 1000;
    const { fired } = applyTick(state, settings({ exited: true }), NOW);
    assert.equal(fired.length, 0);
  });

  test("remembered item fires once and dedupes pending", () => {
    const state = emptyState();
    state.items.push({
      id: "i1",
      text: "Reply to Sam",
      createdAt: NOW - 31 * 60_000,
      intervalMin: 30,
      nextDueAt: NOW - 60_000,
      snoozedUntil: null,
      status: "pending",
      quick: false,
    });
    const first = applyTick(state, settings(), NOW);
    assert.equal(first.fired.filter((p) => p.refId === "item:i1").length, 1);
    const second = applyTick(first.state, settings(), NOW + 60_000);
    assert.equal(second.fired.length, 0);
  });

  test("snoozed item does not fire until snooze passes", () => {
    const state = emptyState();
    state.items.push({
      id: "i2",
      text: "Call landlord",
      createdAt: NOW - 3600_000,
      intervalMin: 30,
      nextDueAt: NOW - 60_000,
      snoozedUntil: NOW + 3 * 3600_000,
      status: "pending",
      quick: true,
    });
    const nowTick = applyTick(state, settings(), NOW);
    assert.equal(nowTick.fired.filter((p) => p.refId === "item:i2").length, 0);
    const later = applyTick(state, settings(), NOW + 3 * 3600_000 + 1000);
    assert.equal(later.fired.filter((p) => p.refId === "item:i2").length, 1);
  });

  test("timer ends once and creates follow-up timer", () => {
    const state = emptyState();
    state.timers.push({
      id: "t1",
      label: "Laundry in washer",
      kind: "timer",
      createdAt: NOW - 45 * 60_000,
      endsAt: NOW - 1000,
      status: "active",
      followUpMinutes: 15,
    });
    const { state: next, fired } = applyTick(state, settings(), NOW);
    assert.equal(fired[0]!.kind, "timer");
    assert.ok(
      next.timers.some((t) => t.kind === "followup" && t.status === "active")
    );
    assert.equal(applyTick(next, settings(), NOW).fired.length, 0);
  });

  test("event countdown fires at T-15 and T-5 exactly once each", () => {
    const state = emptyState();
    const eventAt = NOW + 15 * 60_000;
    state.timers.push({
      id: "e1",
      label: "Dentist",
      kind: "event",
      createdAt: NOW - 3600_000,
      endsAt: eventAt,
      status: "active",
      fired15: false,
      fired5: false,
    });
    const first = applyTick(state, settings(), NOW + 1000);
    assert.ok(first.fired.some((p) => p.text.includes("15 minutes")));
    const again = applyTick(first.state, settings(), NOW + 2000);
    assert.ok(!again.fired.some((p) => p.text.includes("15 minutes")));
    const five = applyTick(
      first.state,
      settings(),
      eventAt - 5 * 60_000 + 1000
    );
    assert.ok(five.fired.some((p) => p.text.includes("5 minutes")));
  });

  test("recap pending fires once per date after recap time", () => {
    const evening = Date.parse("2026-12-11T21:45:00");
    const first = applyTick(emptyState(), settings(), evening);
    assert.ok(first.fired.some((p) => p.kind === "recap"));
    const second = applyTick(first.state, settings(), evening + 60000);
    assert.ok(!second.fired.some((p) => p.kind === "recap"));
  });

  test("meal anchor fires once per day", () => {
    const lunch = Date.parse("2026-12-11T12:35:00");
    const first = applyTick(emptyState(), settings(), lunch);
    assert.ok(first.fired.some((p) => p.kind === "anchor"));
    const second = applyTick(first.state, settings(), lunch + 60000);
    assert.ok(!second.fired.some((p) => p.kind === "anchor"));
  });
});

describe("pending actions", () => {
  function stateWithItemPending(): MateState {
    const state = emptyState();
    state.items.push({
      id: "i1",
      text: "Reply to Sam",
      createdAt: NOW - 3600_000,
      intervalMin: 30,
      nextDueAt: NOW + 30 * 60_000,
      snoozedUntil: null,
      status: "pending",
      quick: false,
    });
    state.pending.push({
      id: "p1",
      kind: "item",
      refId: "item:i1",
      text: "Reply to Sam",
      cue: "reminder",
      firedAt: NOW,
    });
    return state;
  }

  test("done completes item, clears pending, logs celebration event", () => {
    const next = actOnPending(stateWithItemPending(), "p1", "done", NOW, null);
    assert.equal(next.pending.length, 0);
    assert.equal(next.items[0]!.status, "done");
    assert.ok(next.dayLog.some((e) => e.type === "done"));
  });

  test("snooze 3h sets snoozedUntil and clears pending", () => {
    const next = actOnPending(
      stateWithItemPending(),
      "p1",
      "snooze",
      NOW,
      3 * 3600_000
    );
    assert.equal(next.pending.length, 0);
    assert.equal(next.items[0]!.snoozedUntil, NOW + 3 * 3600_000);
  });

  test("dismiss clears pending only, item stays pending", () => {
    const next = actOnPending(
      stateWithItemPending(),
      "p1",
      "dismiss",
      NOW,
      null
    );
    assert.equal(next.pending.length, 0);
    assert.equal(next.items[0]!.status, "pending");
    assert.equal(next.items[0]!.snoozedUntil, null);
  });
});

describe("persona draft", () => {
  const answers = {
    ageBand: "adult",
    genderPresentation: "neutral",
    archetype: "guide",
    personality: "warm",
    tone: "gentle",
    humour: "sometimes",
    formality: "friendly",
  };

  test("accepts valid JSON draft matching answers", () => {
    const text = JSON.stringify({
      name: "Rowan",
      ageBand: "adult",
      genderPresentation: "neutral",
      archetype: "guide",
      personality: "warm",
      tone: "gentle",
      humour: "sometimes",
      formality: "friendly",
      narrative: "A calm guide for the workday.",
    });
    const result = validatePersonaDraft(text, answers);
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.persona.name, "Rowan");
  });

  test("rejects draft contradicting quiz answers", () => {
    const text = JSON.stringify({
      name: "Rowan",
      ageBand: "young-adult",
      genderPresentation: "neutral",
      archetype: "guide",
      personality: "warm",
      tone: "gentle",
      humour: "sometimes",
      formality: "friendly",
      narrative: "x",
    });
    assert.equal(validatePersonaDraft(text, answers).ok, false);
  });

  test("fallback persona is deterministic and archetype based", () => {
    const a = fallbackPersona(answers);
    const b = fallbackPersona(answers);
    assert.deepEqual(a, b);
    assert.equal(a.archetype, "guide");
    assert.ok(a.name.length > 0);
  });
});

describe("capability expansions", () => {
  test("accepts closed-schema expansion", () => {
    const result = validateExpansion({
      id: "stretch",
      name: "Stretch prompt",
      trigger: { type: "interval", minutes: 60 },
      cue: "reminder",
      message: "Roll your shoulders once.",
      actions: ["show-pop"],
      enabled: true,
    });
    assert.equal(result.ok, true);
  });

  test("rejects code execution actions and long messages", () => {
    const result = validateExpansion({
      id: "bad",
      name: "Bad",
      trigger: { type: "manual" },
      cue: "reminder",
      message: "x".repeat(281),
      actions: ["run-shell"],
      enabled: true,
    });
    assert.equal(result.ok, false);
  });

  test("parses fenced proposal from chat text", () => {
    const text = [
      "Here is an idea:",
      "```mate-expansion",
      JSON.stringify({
        id: "tea",
        name: "Tea check",
        trigger: { type: "interval", minutes: 90 },
        cue: "reminder",
        message: "Check your tea is still hot.",
        actions: ["show-pop"],
        enabled: true,
      }),
      "```",
    ].join("\n");
    const parsed = parseExpansionProposal(text);
    assert.equal(parsed?.id, "tea");
  });

  test("instructions text stays within 4096 chars and lists enabled only", () => {
    const text = instructionsText([
      {
        id: "on1",
        name: "Stretch prompt",
        trigger: { type: "interval", minutes: 60 },
        cue: "reminder",
        message: "Roll your shoulders once.",
        actions: ["show-pop"],
        enabled: true,
      },
      {
        id: "off1",
        name: "Secret disabled thing",
        trigger: { type: "manual" },
        cue: "reminder",
        message: "Off.",
        actions: ["show-pop"],
        enabled: false,
      },
    ]);
    assert.ok(text.length <= 4096);
    assert.ok(text.includes("Stretch prompt"));
    assert.ok(!text.includes("Secret disabled thing"));
  });
});

describe("jokes and intents", () => {
  const jokes = [
    {
      setup: "Why did the scarecrow win an award?",
      punchline: "Outstanding in his field.",
    },
    {
      setup: "What do you call a fish wearing a bow tie?",
      punchline: "Sofishticated.",
    },
  ];

  test("no repeat until pool exhausted, then resets", () => {
    const first = nextJoke(jokes, [], () => 0);
    assert.ok(first);
    const second = nextJoke(jokes, first!.usedIds, () => 0);
    assert.ok(second);
    assert.notEqual(first!.joke.punchline, second!.joke.punchline);
    const third = nextJoke(jokes, second!.usedIds, () => 0);
    assert.ok(third);
    assert.equal(third!.usedIds.length, 1);
  });

  test("remember intent parses and rejects ordinary chat", () => {
    assert.equal(
      parseRememberIntent("remember to reply to Sam"),
      "reply to Sam"
    );
    assert.equal(
      parseRememberIntent("please remember Sam owns the car"),
      "Sam owns the car"
    );
    assert.equal(parseRememberIntent("tell me a joke"), null);
  });

  test("coin flip respects injected random", () => {
    assert.equal(
      coinFlip("A", "B", () => 0.1),
      "A"
    );
    assert.equal(
      coinFlip("A", "B", () => 0.9),
      "B"
    );
  });

  test("hashSeed is stable", () => {
    assert.equal(hashSeed("rowan-guide"), hashSeed("rowan-guide"));
    assert.notEqual(hashSeed("a"), hashSeed("b"));
  });

  test("joke reset does not repeat the last punchline", () => {
    const last = jokes[1]!.punchline;
    for (let i = 0; i < 20; i++) {
      const picked = nextJoke(jokes, usedAll(), Math.random);
      assert.notEqual(picked!.joke.punchline, last);
    }
    function usedAll() {
      return jokes.map((j) => j.punchline);
    }
  });
});

describe("recap dismiss and snooze", () => {
  const evening = Date.parse("2026-12-11T21:45:00");

  test("dismissed recap does not refire same day", () => {
    const first = applyTick(emptyState(), settings(), evening);
    const recap = first.fired.find((p) => p.kind === "recap")!;
    const dismissed = actOnPending(
      first.state,
      recap.id,
      "dismiss",
      evening,
      null
    );
    const later = applyTick(dismissed, settings(), evening + 5 * 60_000);
    assert.equal(later.fired.filter((p) => p.kind === "recap").length, 0);
  });

  test("snoozed recap refires only after snooze passes", () => {
    const first = applyTick(emptyState(), settings(), evening);
    const recap = first.fired.find((p) => p.kind === "recap")!;
    const snoozed = actOnPending(
      first.state,
      recap.id,
      "snooze",
      evening,
      3 * 3600_000
    );
    const soon = applyTick(snoozed, settings(), evening + 30 * 60_000);
    assert.equal(soon.fired.filter((p) => p.kind === "recap").length, 0);
    const later = applyTick(
      snoozed,
      settings(),
      evening + 3 * 3600_000 + 60_000
    );
    assert.ok(later.fired.some((p) => p.kind === "recap"));
  });
});

describe("timer and event snooze semantics", () => {
  test("snoozing a plain timer reschedules endsAt", () => {
    const state = emptyState();
    state.timers.push({
      id: "t1",
      label: "Laundry",
      kind: "timer",
      createdAt: NOW - 3600_000,
      endsAt: NOW - 1000,
      status: "active",
    });
    const fired = applyTick(state, settings(), NOW);
    const entry = fired.fired.find((p) => p.kind === "timer")!;
    const snoozed = actOnPending(
      fired.state,
      entry.id,
      "snooze",
      NOW,
      3600_000
    );
    const timer = snoozed.timers.find((t) => t.id === "t1")!;
    assert.equal(timer.endsAt, NOW + 3600_000);
    assert.equal(
      snoozed.pending.filter((p) => p.refId === "timer:t1").length,
      0
    );
  });

  test("Done on T-15 event warning does not kill T-5", () => {
    const state = emptyState();
    const eventAt = NOW + 15 * 60_000;
    state.timers.push({
      id: "e1",
      label: "Dentist",
      kind: "event",
      createdAt: NOW - 3600_000,
      endsAt: eventAt,
      status: "active",
      fired15: false,
      fired5: false,
    });
    const first = applyTick(state, settings(), NOW + 1000);
    const warn = first.fired.find((p) => p.refId === "timer:e1:15")!;
    const done = actOnPending(first.state, warn.id, "done", NOW + 2000, null);
    assert.equal(done.timers.find((t) => t.id === "e1")!.status, "active");
    const five = applyTick(done, settings(), eventAt - 5 * 60_000 + 1000);
    assert.ok(five.fired.some((p) => p.refId === "timer:e1:5"));
  });

  test("snoozing an anchor delays it past the snooze", () => {
    const lunch = Date.parse("2026-12-11T12:35:00");
    const first = applyTick(emptyState(), settings(), lunch);
    const anchor = first.fired.find((p) => p.kind === "anchor")!;
    const snoozed = actOnPending(
      first.state,
      anchor.id,
      "snooze",
      lunch,
      3600_000
    );
    const soon = applyTick(snoozed, settings(), lunch + 30 * 60_000);
    assert.equal(soon.fired.filter((p) => p.kind === "anchor").length, 0);
    const later = applyTick(snoozed, settings(), lunch + 3600_000 + 60_000);
    assert.ok(later.fired.some((p) => p.kind === "anchor"));
  });

  test("stale morning anchors do not pop in the evening", () => {
    const evening = Date.parse("2026-12-11T21:45:00");
    const { fired } = applyTick(emptyState(), settings(), evening);
    assert.ok(!fired.some((p) => p.text.includes("Meal check")));
  });
});

describe("expansion execution in tick", () => {
  const expansion = {
    id: "stretch",
    name: "Stretch prompt",
    trigger: { type: "interval", minutes: 60 } as const,
    cue: "stretch" as const,
    message: "Roll your shoulders once.",
    actions: ["show-pop", "set-cue"],
    enabled: true,
  };

  test("interval expansion initializes then fires with actions", () => {
    const state = emptyState();
    state.expansions.push(structuredClone(expansion) as typeof expansion);
    // initialize on first tick (no fire), fire 61 minutes later
    const init = applyTick(state, settings(), NOW);
    assert.equal(init.fired.filter((p) => p.kind === "expansion").length, 0);
    const later = applyTick(init.state, settings(), NOW + 61 * 60_000);
    const fired = later.fired.find((p) => p.kind === "expansion");
    assert.ok(fired);
    assert.deepEqual(fired!.actions, ["show-pop", "set-cue"]);
  });

  test("manual expansion never fires from tick", () => {
    const state = emptyState();
    state.expansions.push({
      ...structuredClone(expansion),
      id: "manual1",
      trigger: { type: "manual" },
    });
    const { fired } = applyTick(state, settings(), NOW + 24 * 3600_000);
    assert.equal(fired.filter((p) => p.kind === "expansion").length, 0);
  });

  test("expansion validation rejects newlines, backticks, non-boolean enabled", () => {
    const base = structuredClone(expansion);
    assert.equal(validateExpansion({ ...base, name: "Bad\nName" }).ok, false);
    assert.equal(
      validateExpansion({ ...base, message: "Has ```fence" }).ok,
      false
    );
    assert.equal(validateExpansion({ ...base, enabled: "false" }).ok, false);
  });
});

describe("settings and state normalization", () => {
  test("validateSettings fills defaults for partial objects", async () => {
    const { validateSettings } = await import("../src/core/engine.ts");
    const result = validateSettings({
      categories: { water: true },
      intervals: {},
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.settings.mealTimesMin, []);
      assert.equal(result.settings.categories.water, true);
      assert.equal(result.settings.categories.food, false);
      assert.equal(result.settings.sensory.animation, "gentle");
    }
    assert.equal(validateSettings("nope").ok, false);
    assert.equal(validateSettings(null).ok, false);
  });

  test("normalizeState survives garbage shapes without throwing", async () => {
    const { normalizeState } = await import("../src/core/engine.ts");
    const state = normalizeState({
      version: 1,
      items: null,
      pending: "junk",
      timers: [{ id: "t1" }, { noId: true }],
      dayLog: [],
      nextDue: { "rule:water": "soon" },
      anchorFired: null,
    });
    assert.deepEqual(state.items, []);
    assert.equal(state.timers.length, 1);
    assert.deepEqual(state.nextDue, {});
    const ticked = applyTick(state, settings(), NOW);
    assert.ok(ticked.state);
  });

  test("breaks answer tunes focus interval default", () => {
    const s = defaultsFromAnswers({ breaks: "few" });
    assert.equal(s.intervals.focus, 90);
  });
});
