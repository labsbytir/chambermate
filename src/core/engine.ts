import {
  CUE_NAMES,
  EXPANSION_ACTIONS,
  NAME_SUGGESTIONS,
  PERSONA_ENUMS,
  RULES,
  SNOOZE_OPTIONS,
  type RuleDef,
} from "./catalog.ts";
import type {
  CategoryId,
  CueName,
  Expansion,
  ExpansionTrigger,
  Joke,
  MateSettings,
  MateState,
  PendingEntry,
  Persona,
  QuizAnswers,
} from "./types.ts";

const MIN_MS = 60_000;

export function parseTimeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function dayKey(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function minutesOfDay(ts: number): number {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}

export function isActiveMinute(min: number, start: number, end: number): boolean {
  if (end <= start) return min >= start || min < end;
  return min >= start && min < end;
}

export function hashSeed(value: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function strAnswer(answers: QuizAnswers, id: string): string | undefined {
  const v = answers[id];
  return typeof v === "string" && v !== "" ? v : undefined;
}

function arrAnswer(answers: QuizAnswers, id: string): string[] {
  const v = answers[id];
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string");
  if (typeof v === "string" && v !== "") return [v];
  return [];
}

export function defaultsFromAnswers(answers: QuizAnswers): MateSettings {
  const categories = Object.fromEntries(
    (
      [
        "water",
        "food",
        "hygiene",
        "biobreak",
        "posture",
        "transitions",
        "timers",
        "messages",
        "medication",
        "stuckTools",
        "capture",
        "dayend",
      ] as CategoryId[]
    ).map((id) => [id, false]),
  ) as Record<CategoryId, boolean>;

  const basics = arrAnswer(answers, "hydrationFood");
  if (basics.includes("water")) categories.water = true;
  if (basics.includes("food")) categories.food = true;
  if (basics.includes("hygiene")) categories.hygiene = true;

  const body = arrAnswer(answers, "bodyBreaks");
  if (body.includes("biobreak")) categories.biobreak = true;
  if (body.includes("posture") || body.includes("eyes")) categories.posture = true;

  const transitions = arrAnswer(answers, "transitions");
  if (transitions.includes("focus") || transitions.includes("countdowns")) {
    categories.transitions = true;
  }
  if (arrAnswer(answers, "chores").includes("timers")) categories.timers = true;

  const messagesMeds = arrAnswer(answers, "messagesMeds");
  if (messagesMeds.includes("messages")) categories.messages = true;
  if (messagesMeds.includes("medication")) categories.medication = true;

  const reset = arrAnswer(answers, "resetTools");
  if (reset.includes("stuck") || reset.includes("reset")) categories.stuckTools = true;
  if (arrAnswer(answers, "capture").length > 0) categories.capture = true;
  if (arrAnswer(answers, "dayend").includes("dayend")) categories.dayend = true;

  const medChoice = arrAnswer(answers, "medicationTimes").filter((v) => v !== "none");
  const medicationTimesMin: number[] = [];
  if (medChoice.includes("morning")) medicationTimesMin.push(9 * 60);
  if (medChoice.includes("evening")) medicationTimesMin.push(21 * 60);
  if (medicationTimesMin.length > 0) categories.medication = true;

  const mealMap: Record<string, number> = {
    breakfast: 8 * 60,
    lunch: 12 * 60 + 30,
    dinner: 18 * 60 + 30,
    snacks: 15 * 60 + 30,
  };
  const mealTimesMin = arrAnswer(answers, "meals")
    .map((m) => mealMap[m])
    .filter((n): n is number => typeof n === "number")
    .sort((a, b) => a - b);

  const activeStartMin = parseTimeToMinutes(strAnswer(answers, "dayStart") ?? "") ?? 9 * 60;
  let activeEndMin = parseTimeToMinutes(strAnswer(answers, "dayEnd") ?? "") ?? 22 * 60;
  if (activeEndMin <= activeStartMin) activeEndMin = (activeStartMin + 600) % 1440;
  const recapTimeMin =
    parseTimeToMinutes(strAnswer(answers, "windDown") ?? "") ?? activeEndMin;

  const animationRaw = strAnswer(answers, "animation");
  const animation =
    animationRaw === "full" || animationRaw === "off" ? animationRaw : "gentle";
  const popupRaw = strAnswer(answers, "popup");

  return {
    version: 1,
    exited: false,
    activeStartMin,
    activeEndMin,
    recapTimeMin,
    categories,
    intervals: { focus: 50, posture: 50, water: 120, biobreak: 120 },
    mealTimesMin,
    medicationTimesMin,
    sensory: {
      animation,
      popupIntensity: popupRaw === "pop" ? "pop" : "fade",
    },
    voiceRequested: strAnswer(answers, "voice") === "on",
    musicEnabled: strAnswer(answers, "music") !== "off",
    musicVolume: 0.7,
  };
}

export function parseSnoozeOption(
  id: string,
  now: number,
): { until: number } | { until: "indefinite" } | null {
  const opt = SNOOZE_OPTIONS.find((o) => o.id === id);
  if (!opt) return null;
  if (opt.ms === null) return { until: "indefinite" };
  return { until: now + opt.ms };
}

function cloneState(state: MateState): MateState {
  return structuredClone(state);
}

function ruleIntervalMs(rule: RuleDef, settings: MateSettings): number {
  const custom = settings.intervals[rule.id as keyof MateSettings["intervals"]];
  const minutes = typeof custom === "number" && custom > 0 ? custom : rule.intervalMin;
  return minutes * MIN_MS;
}

function ruleEnabled(rule: RuleDef, settings: MateSettings): boolean {
  return !settings.exited && settings.categories[rule.category] === true;
}

export function ensureRuleNextDue(
  stateIn: MateState,
  settings: MateSettings,
  now: number,
): MateState {
  const state = cloneState(stateIn);
  for (const rule of RULES) {
    const key = `rule:${rule.id}`;
    if (ruleEnabled(rule, settings)) {
      if (typeof state.nextDue[key] !== "number") {
        state.nextDue[key] = now + ruleIntervalMs(rule, settings) + rule.offsetMin * MIN_MS;
      }
    } else {
      delete state.nextDue[key];
    }
  }
  return state;
}

function advanceAligned(nextDue: number, intervalMs: number, now: number): number {
  if (nextDue > now) return nextDue;
  const steps = Math.floor((now - nextDue) / intervalMs) + 1;
  return nextDue + steps * intervalMs;
}

function logEvent(state: MateState, ts: number, type: string, text: string): void {
  state.dayLog.push({ id: `log-${ts}-${state.dayLog.length}`, ts, type, text });
  if (state.dayLog.length > 5000) {
    state.dayLog.splice(0, state.dayLog.length - 5000);
  }
}

function addPending(
  state: MateState,
  fired: PendingEntry[],
  entry: Omit<PendingEntry, "id">,
): PendingEntry | null {
  if (state.pending.some((p) => p.refId === entry.refId)) return null;
  const full: PendingEntry = { ...entry, id: `${entry.refId}@${entry.firedAt}` };
  state.pending.push(full);
  fired.push(full);
  return full;
}

export function applyTick(
  stateIn: MateState,
  settings: MateSettings,
  now: number,
): { state: MateState; fired: PendingEntry[] } {
  let state = ensureRuleNextDue(stateIn, settings, now);
  const fired: PendingEntry[] = [];
  if (settings.exited) return { state, fired };

  const nowMin = minutesOfDay(now);
  const active = isActiveMinute(nowMin, settings.activeStartMin, settings.activeEndMin);
  const today = dayKey(now);

  if (active) {
    for (const rule of RULES) {
      if (!ruleEnabled(rule, settings)) continue;
      const key = `rule:${rule.id}`;
      const due = state.nextDue[key];
      if (typeof due !== "number" || due > now) continue;
      state.nextDue[key] = advanceAligned(due, ruleIntervalMs(rule, settings), now);
      const added = addPending(state, fired, {
        kind: "rule",
        refId: key,
        text: rule.popText,
        cue: rule.cue,
        firedAt: now,
      });
      if (added) logEvent(state, now, "fired", rule.popText);
    }
  }

  for (const item of state.items) {
    if (item.status !== "pending") continue;
    if (item.snoozedUntil === "indefinite") continue;
    if (typeof item.snoozedUntil === "number" && item.snoozedUntil > now) continue;
    if (typeof item.snoozedUntil === "number" && item.snoozedUntil <= now) {
      item.snoozedUntil = null;
      item.nextDueAt = now;
    }
    if (item.nextDueAt > now) continue;
    item.nextDueAt = advanceAligned(item.nextDueAt, item.intervalMin * MIN_MS, now);
    const added = addPending(state, fired, {
      kind: "item",
      refId: `item:${item.id}`,
      text: item.text,
      cue: "reminder",
      firedAt: now,
    });
    if (added) logEvent(state, now, "fired", item.text);
  }

  for (const timer of state.timers) {
    if (timer.status !== "active") continue;
    if (timer.kind === "event") {
      const eventAt = timer.endsAt;
      if (!timer.fired15 && now >= eventAt - 15 * MIN_MS) {
        timer.fired15 = true;
        const added = addPending(state, fired, {
          kind: "event",
          refId: `timer:${timer.id}:15`,
          text: `${timer.label} starts in 15 minutes. Start wrapping up and grab what you need.`,
          cue: "reminder",
          firedAt: now,
        });
        if (added) logEvent(state, now, "fired", `${timer.label} in 15 minutes`);
      }
      if (!timer.fired5 && now >= eventAt - 5 * MIN_MS) {
        timer.fired5 = true;
        const added = addPending(state, fired, {
          kind: "event",
          refId: `timer:${timer.id}:5`,
          text: `${timer.label} starts in 5 minutes. Time to head out.`,
          cue: "reminder",
          firedAt: now,
        });
        if (added) logEvent(state, now, "fired", `${timer.label} in 5 minutes`);
      }
      if (now >= eventAt) timer.status = "fired";
      continue;
    }
    if (timer.endsAt > now) continue;
    timer.status = "fired";
    const added = addPending(state, fired, {
      kind: "timer",
      refId: `timer:${timer.id}`,
      text: `${timer.label} finished.`,
      cue: "reminder",
      firedAt: now,
    });
    if (added) logEvent(state, now, "timer-finished", timer.label);
    if (timer.followUpMinutes && timer.followUpMinutes > 0) {
      const followId = `${timer.id}-follow`;
      if (!state.timers.some((t) => t.id === followId)) {
        state.timers.push({
          id: followId,
          label: `${timer.label} follow-up: move it to the next step`,
          kind: "followup",
          createdAt: now,
          endsAt: now + timer.followUpMinutes * MIN_MS,
          status: "active",
          followUpMinutes: null,
          fired15: false,
          fired5: false,
        });
      }
    }
  }

  const fireAnchor = (
    key: string,
    due: boolean,
    text: string,
    cue: CueName,
  ): void => {
    if (!due) return;
    const stamp = `${today}:${key}`;
    if (state.anchorFired[stamp]) return;
    state.anchorFired[stamp] = true;
    const added = addPending(state, fired, {
      kind: "anchor",
      refId: `anchor:${key}:${today}`,
      text,
      cue,
      firedAt: now,
    });
    if (added) logEvent(state, now, "fired", text);
  };

  if (settings.categories.food && active) {
    for (const min of settings.mealTimesMin) {
      fireAnchor(
        `meal-${min}`,
        nowMin >= min,
        "Meal check: have you had food or a drink with protein since your last meal window?",
        "food",
      );
    }
  }
  if (settings.categories.medication) {
    for (const min of settings.medicationTimesMin) {
      fireAnchor(
        `med-${min}`,
        nowMin >= min,
        "Medication cue you set for this time. No tracking, just the nudge.",
        "reminder",
      );
    }
  }
  if (settings.categories.hygiene && active) {
    fireAnchor(
      "hygiene-morning",
      nowMin >= settings.activeStartMin,
      "Morning hygiene anchor: teeth, face, shower — whichever matters today.",
      "reminder",
    );
    fireAnchor(
      "hygiene-evening",
      nowMin >= settings.activeEndMin - 30,
      "Evening hygiene anchor before wind-down.",
      "sleepy",
    );
  }

  if (
    nowMin >= settings.recapTimeMin &&
    state.lastRecapDate !== today &&
    !state.pending.some((p) => p.kind === "recap")
  ) {
    const added = addPending(state, fired, {
      kind: "recap",
      refId: `recap:${today}`,
      text: "Your day is in the Day Log. Ready for your Recap and end-of-day bundle?",
      cue: "celebrate",
      firedAt: now,
    });
    if (added) logEvent(state, now, "recap-due", "Recap due");
  }

  state = state;
  return { state, fired };
}

export function actOnPending(
  stateIn: MateState,
  pendingId: string,
  action: "done" | "dismiss" | "snooze",
  now: number,
  snoozeMs: number | "indefinite" | null,
): MateState {
  const state = cloneState(stateIn);
  const index = state.pending.findIndex((p) => p.id === pendingId);
  if (index < 0) return state;
  const entry = state.pending[index]!;
  state.pending.splice(index, 1);

  if (action === "done") {
    if (entry.kind === "item") {
      const item = state.items.find((i) => `item:${i.id}` === entry.refId);
      if (item) item.status = "done";
    }
    if (entry.kind === "recap") {
      state.lastRecapDate = dayKey(now);
    }
    if (entry.kind === "timer" || entry.kind === "event") {
      const timer = state.timers.find((t) => entry.refId.startsWith(`timer:${t.id}`));
      if (timer) timer.status = "done";
    }
    logEvent(state, now, "done", entry.text);
    return state;
  }

  if (action === "dismiss") {
    logEvent(state, now, "dismissed", entry.text);
    return state;
  }

  // snooze
  if (entry.kind === "item") {
    const item = state.items.find((i) => `item:${i.id}` === entry.refId);
    if (item) {
      item.snoozedUntil =
        snoozeMs === "indefinite" || snoozeMs === null
          ? "indefinite"
          : now + snoozeMs;
    }
  } else if (entry.kind === "rule") {
    const delay =
      snoozeMs === "indefinite" || snoozeMs === null ? 365 * 24 * 3600_000 : snoozeMs;
    state.nextDue[entry.refId] = now + delay;
  }
  logEvent(state, now, "snoozed", entry.text);
  return state;
}

const PERSONA_FIELDS = [
  "ageBand",
  "genderPresentation",
  "archetype",
  "personality",
  "tone",
  "humour",
  "formality",
] as const;

export function validatePersonaDraft(
  text: string,
  answers: QuizAnswers,
): { ok: true; persona: Persona } | { ok: false; reason: string } {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, reason: "no JSON object" };
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return { ok: false, reason: "invalid JSON" };
  }
  if (!raw || typeof raw !== "object") return { ok: false, reason: "not an object" };
  const obj = raw as Record<string, unknown>;
  const name = typeof obj["name"] === "string" ? obj["name"].trim() : "";
  if (name.length < 1 || name.length > 40) return { ok: false, reason: "bad name" };
  const persona: Record<string, string> = { name };
  for (const field of PERSONA_FIELDS) {
    const value = obj[field];
    const allowed = PERSONA_ENUMS[field] ?? [];
    if (typeof value !== "string" || !allowed.includes(value)) {
      return { ok: false, reason: `bad ${field}` };
    }
    const expected = answers[field];
    if (typeof expected === "string" && expected !== "" && expected !== value) {
      return { ok: false, reason: `${field} contradicts quiz answer` };
    }
    persona[field] = value;
  }
  const narrativeRaw = obj["narrative"];
  const narrative =
    typeof narrativeRaw === "string" ? narrativeRaw.slice(0, 600) : "";
  return {
    ok: true,
    persona: { ...(persona as unknown as Persona), narrative },
  };
}

export function fallbackPersona(answers: QuizAnswers): Persona {
  const pick = (field: string, fallback: string): string => {
    const v = answers[field];
    return typeof v === "string" && (PERSONA_ENUMS[field] ?? []).includes(v) ? v : fallback;
  };
  const archetype = pick("archetype", "guide");
  const names = NAME_SUGGESTIONS[archetype] ?? NAME_SUGGESTIONS["guide"]!;
  const name = names[Number.parseInt(hashSeed(JSON.stringify(answers)), 16) % names.length]!;
  const tone = pick("tone", "gentle");
  return {
    name,
    ageBand: pick("ageBand", "adult"),
    genderPresentation: pick("genderPresentation", "neutral"),
    archetype,
    personality: pick("personality", "warm"),
    tone,
    humour: pick("humour", "sometimes"),
    formality: pick("formality", "friendly"),
    narrative: `A ${tone} ${archetype} companion for your workday: steady check-ins, remembered intentions, and an encouraging end-of-day Recap.`,
  };
}

export function validateExpansion(
  input: unknown,
): { ok: true; expansion: Expansion } | { ok: false; reasons: string[] } {
  const reasons: string[] = [];
  if (!input || typeof input !== "object") return { ok: false, reasons: ["not an object"] };
  const obj = input as Record<string, unknown>;

  const id = typeof obj["id"] === "string" ? obj["id"] : "";
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) reasons.push("bad id");
  const name = typeof obj["name"] === "string" ? obj["name"].trim() : "";
  if (name.length < 1 || name.length > 60) reasons.push("bad name");

  let trigger: ExpansionTrigger | null = null;
  const rawTrigger = obj["trigger"];
  if (rawTrigger && typeof rawTrigger === "object") {
    const t = rawTrigger as Record<string, unknown>;
    if (t["type"] === "interval") {
      const minutes = t["minutes"];
      if (typeof minutes === "number" && Number.isInteger(minutes) && minutes >= 5 && minutes <= 1440) {
        trigger = { type: "interval", minutes };
      } else reasons.push("bad interval minutes");
    } else if (t["type"] === "times") {
      const times = t["times"];
      if (
        Array.isArray(times) &&
        times.length >= 1 &&
        times.length <= 8 &&
        times.every((x) => typeof x === "string" && parseTimeToMinutes(x) !== null)
      ) {
        trigger = { type: "times", times: times as string[] };
      } else reasons.push("bad times");
    } else if (t["type"] === "manual") {
      trigger = { type: "manual" };
    } else {
      reasons.push("bad trigger type");
    }
  } else {
    reasons.push("missing trigger");
  }

  const cueRaw = obj["cue"];
  const cue = (CUE_NAMES as string[]).includes(cueRaw as string)
    ? (cueRaw as CueName)
    : null;
  if (!cue) reasons.push("bad cue");

  const message = typeof obj["message"] === "string" ? obj["message"].trim() : "";
  if (message.length < 1 || message.length > 280) reasons.push("bad message");

  const actionsRaw = obj["actions"];
  let actions: string[] = [];
  if (Array.isArray(actionsRaw) && actionsRaw.length >= 1 && actionsRaw.length <= 4) {
    actions = actionsRaw.filter((a): a is string => typeof a === "string");
    if (
      actions.length !== actionsRaw.length ||
      actions.some((a) => !EXPANSION_ACTIONS.includes(a)) ||
      new Set(actions).size !== actions.length
    ) {
      reasons.push("bad actions");
      actions = [];
    }
  } else {
    reasons.push("bad actions");
  }

  if (reasons.length > 0 || !trigger || !cue) {
    return { ok: false, reasons: reasons.length ? reasons : ["invalid expansion"] };
  }
  return {
    ok: true,
    expansion: {
      id,
      name,
      trigger,
      cue,
      message,
      actions,
      enabled: obj["enabled"] !== false,
    },
  };
}

export function parseExpansionProposal(text: string): Expansion | null {
  const match = /```mate-expansion\s*([\s\S]*?)```/.exec(text);
  if (!match) return null;
  try {
    const result = validateExpansion(JSON.parse(match[1] ?? ""));
    return result.ok ? result.expansion : null;
  } catch {
    return null;
  }
}

export function instructionsText(expansions: Expansion[]): string {
  const enabled = expansions.filter((e) => e.enabled);
  const lines = [
    "Chamber Mate is active in this OpenChamber workspace.",
    "Mate is the user's local companion: reminders, remembered items, and a daily Recap. Its schedule is internal; do not duplicate its pops in chat.",
    "Capability Expansion contract v1 (data only, user-approved in the Mate panel): JSON with id (kebab), name, trigger {type:interval,minutes 5-1440} | {type:times,times:[HH:MM]} | {type:manual}, cue (idle|thinking|joke|sleepy|reminder|celebrate|breathing|water|food|stretch), message (1-280 chars), actions subset of [show-pop,tell-joke,play-music,stop-music,set-cue], enabled boolean.",
    "To propose an expansion, reply with a fenced block: ```mate-expansion { ... } ``` and nothing else executes it; the user approves in the panel. Never claim an expansion is active without approval.",
    "Tone rules from the user's Persona apply to Mate only. Never give medical advice or diagnoses.",
  ];
  if (enabled.length > 0) {
    lines.push("Active expansions:");
    for (const e of enabled) {
      const trig =
        e.trigger.type === "interval"
          ? `every ${e.trigger.minutes}m`
          : e.trigger.type === "times"
            ? `at ${e.trigger.times.join(", ")}`
            : "manual";
      lines.push(`- ${e.name} (${trig}): ${e.message}`);
    }
  }
  const text = lines.join("\n");
  return text.length <= 4096 ? text : text.slice(0, 4096);
}

export function nextJoke(
  jokes: Joke[],
  usedIds: string[],
  rand: () => number = Math.random,
): { joke: Joke; usedIds: string[] } | null {
  if (jokes.length === 0) return null;
  const available = jokes.filter((j) => !usedIds.includes(j.punchline));
  if (available.length === 0) {
    const pick = jokes[Math.floor(rand() * jokes.length)]!;
    return { joke: pick, usedIds: [pick.punchline] };
  }
  const pick = available[Math.floor(rand() * available.length)]!;
  return { joke: pick, usedIds: [...usedIds, pick.punchline] };
}

export function parseRememberIntent(text: string): string | null {
  const match = /^\s*(?:please\s+)?remember(?:\s+to)?\s+(.+?)\s*\.?\s*$/i.exec(text);
  if (!match) return null;
  const rest = (match[1] ?? "").trim();
  return rest.length >= 1 && rest.length <= 500 ? rest : null;
}

export function coinFlip(a: string, b: string, rand: () => number = Math.random): string {
  return rand() < 0.5 ? a : b;
}

export function emptyState(): MateState {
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
