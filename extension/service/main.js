// src/service/main.ts
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path2 from "node:path";
import { fileURLToPath } from "node:url";

// node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/scrollbar-style.js
var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
function installGuestScrollbarActivity(doc) {
  const root = doc.documentElement;
  if (root.hasAttribute("data-oc-scrollbar-activity"))
    return;
  root.setAttribute("data-oc-scrollbar-activity", "");
  const timers = /* @__PURE__ */ new WeakMap();
  doc.addEventListener("scroll", (event) => {
    const target = event.target === doc ? root : event.target;
    if (!(target instanceof Element))
      return;
    if (!target.hasAttribute("data-oc-scrolling"))
      target.setAttribute("data-oc-scrolling", "");
    const pending = timers.get(target);
    if (pending !== void 0)
      clearTimeout(pending);
    timers.set(target, setTimeout(() => {
      timers.delete(target);
      target.removeAttribute("data-oc-scrolling");
    }, 1e3));
  }, { capture: true, passive: true });
}
var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;

// node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/manifest.js
var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);

// node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/session-events.js
var GUEST_SESSION_EVENT_TYPES = [
  "turn-finished",
  "turn-failed",
  "permission-asked",
  "question-asked",
  "turn-started",
  "session-created",
  "session-archived",
  "session-deleted"
];
var SESSION_EVENTS_IDLE_MS = 10 * 6e4;
var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);

// node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/service-host.js
var SERVICE_HOST_PATH = "/service/call";
var OPENCHAMBER_HOST_CALLBACK_URL_ENV = "OPENCHAMBER_HOST_CALLBACK_URL";
var SERVICE_HOST_TIMEOUT_MS = 3e4;
var SERVICE_SCHEDULE_WIRE_VERSION = 1;
var SERVICE_SCHEDULE_IDLE_MS = 10 * 6e4;
var readServiceScheduleRequest = (body) => {
  let wire;
  try {
    wire = JSON.parse(body);
  } catch {
    return null;
  }
  if (Object(wire) !== wire || wire === null)
    return null;
  const { v, requestId, id, at } = wire;
  if (v !== SERVICE_SCHEDULE_WIRE_VERSION)
    return null;
  if (String(requestId) !== requestId || requestId.length === 0)
    return null;
  if (String(id) !== id || id.length === 0)
    return null;
  if (!Number.isFinite(at))
    return null;
  return { v: SERVICE_SCHEDULE_WIRE_VERSION, requestId, id, at: Number(at) };
};
var MENTIONS_IDLE_MS = 10 * 6e4;
var ServiceHostError = class extends Error {
  code;
  status;
  constructor(message, code, status) {
    super(message);
    this.name = "ServiceHostError";
    this.code = code;
    this.status = status;
  }
};
var createServiceHost = ({ env }) => {
  const call = async (method, input) => {
    const base = env[OPENCHAMBER_HOST_CALLBACK_URL_ENV];
    const token = env.OPENCHAMBER_SERVICE_TOKEN;
    if (!base || !token)
      throw new ServiceHostError("This service was not started by OpenChamber.", "HOST_UNAVAILABLE", 0);
    let response;
    try {
      response = await fetch(`${base.replace(/\/+$/, "")}${SERVICE_HOST_PATH}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ method, input }),
        signal: AbortSignal.timeout(SERVICE_HOST_TIMEOUT_MS)
      });
    } catch {
      throw new ServiceHostError("OpenChamber did not answer.", "HOST_UNAVAILABLE", 0);
    }
    const body = await response.json().catch(() => null);
    if (response.ok && body?.result !== void 0)
      return body.result;
    throw new ServiceHostError(body?.error?.message ?? `OpenChamber answered HTTP ${response.status}.`, body?.error?.code ?? "HOST_UNAVAILABLE", response.status);
  };
  return {
    sessions: {
      start: (input) => call("sessions.start", input),
      send: (sessionId, prompt) => call("sessions.send", { sessionId, prompt }),
      retry: (sessionId) => call("sessions.retry", { sessionId }),
      status: (sessionId) => call("sessions.status", { sessionId }),
      lastReply: (sessionId) => call("sessions.lastReply", { sessionId }),
      stop: (sessionId) => call("sessions.stop", { sessionId }),
      answerPermission: (sessionId, requestId, answer) => call("sessions.answerPermission", { sessionId, requestId, ...answer }),
      answerForm: (sessionId, formId, values, message) => call("sessions.answerForm", { sessionId, formId, values, ...message === void 0 ? {} : { message } })
    },
    setInstructions: (directory, text) => call("instructions.set", { directory, text }),
    emit: (topic, data) => call("panels.emit", { topic, data }),
    readSettings: () => call("settings.read", {}).then(({ settings }) => settings),
    needsConfiguration: (message) => call("status.set", { needsConfiguration: message }),
    setMark: (target, mark) => call("marks.set", { target, mark }),
    providerAccounts: {
      list: () => call("providerAccounts.list", {}).then(({ providers }) => providers),
      activate: (input) => call("providerAccounts.activate", input)
    }
  };
};

// node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/contract.js
var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
var GUEST_GENERATE_LATE_KEEP_MS = 60 * 6e4;
var HOST_REQUEST_ERROR_CODES = [
  "HOST_UNAVAILABLE",
  "HOST_TIMEOUT",
  "HOST_REJECTED",
  "DISCONNECTED",
  "DISABLED",
  "BAD_PATH",
  "NO_INTEGRATION",
  "NO_SERVICE",
  "SERVICE_FAILED",
  "REQUEST_FAILED",
  "RESPONSE_TOO_LARGE",
  "NO_SESSION",
  "SESSION_BUSY",
  "NOT_GRANTED",
  "NO_DIRECTORY",
  "NOT_FOUND",
  "FILE_TOO_LARGE",
  "DENIED",
  "NO_MODEL",
  "MODEL_FAILED",
  "UNSUPPORTED"
];
var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);

// node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/service-providers.js
var BROWSER_CONTROL_ACTIONS = [
  "browser.open",
  "browser.snapshot",
  "browser.click",
  "browser.type",
  "browser.select",
  "browser.scroll",
  "browser.back",
  "browser.forward",
  "browser.inspect",
  "browser.capture",
  "browser.resize",
  "browser.close"
];
var BROWSER_PROVIDER_IDLE_MS = 10 * 6e4;
var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 6e4;
var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 6e4;
var TRACKER_PROVIDER_IDLE_MS = 10 * 6e4;
var QUOTA_PROVIDER_IDLE_MS = 10 * 6e4;

// node_modules/.pnpm/@openchamber+sdk@2.9.1/node_modules/@openchamber/sdk/dist/service-surface.js
var SURFACE_CONTROLLERS = ["none", "agent", "user"];
var CONTROLLERS = new Set(SURFACE_CONTROLLERS);

// src/core/catalog.ts
function timeOptions(fromHour, toHour) {
  const out = [];
  for (let h = fromHour; h <= toHour; h++) {
    const hh = String(h).padStart(2, "0");
    out.push({ value: `${hh}:00`, label: `${hh}:00` });
  }
  return out;
}
var QUIZ_QUESTIONS = [
  {
    id: "ageBand",
    group: "persona",
    title: "How old should your guide seem?",
    help: "This is the Mate persona you will spend the workday with.",
    kind: "single",
    options: [
      { value: "young-adult", label: "Young adult (18\u201329)" },
      { value: "adult", label: "Adult (30\u201349)" },
      { value: "older-adult", label: "Older adult (50+)" }
    ]
  },
  {
    id: "genderPresentation",
    group: "persona",
    title: "Which gender presentation feels right?",
    help: "Shapes wording and the avatar shortlist, never your profile.",
    kind: "single",
    options: [
      { value: "feminine", label: "Feminine" },
      { value: "masculine", label: "Masculine" },
      { value: "neutral", label: "Neutral" },
      { value: "androgynous", label: "Androgynous" }
    ]
  },
  {
    id: "archetype",
    group: "persona",
    title: "Pick a guide role",
    help: "Profession-like flavour for how the Mate helps.",
    kind: "single",
    options: [
      { value: "guide", label: "Guide \u2014 steady directions" },
      { value: "coach", label: "Coach \u2014 momentum and next steps" },
      { value: "buddy", label: "Buddy \u2014 side-by-side company" },
      { value: "caregiver", label: "Care companion \u2014 gentle check-ins" }
    ]
  },
  {
    id: "personality",
    group: "persona",
    title: "Pick a personality",
    help: "One main flavour. You can edit traits later.",
    kind: "single",
    options: [
      { value: "warm", label: "Warm" },
      { value: "playful", label: "Playful" },
      { value: "calm", label: "Calm" },
      { value: "direct", label: "Direct" }
    ]
  },
  {
    id: "tone",
    group: "persona",
    title: "Pick a tone for reminders",
    help: "How check-ins and the daily Recap should sound.",
    kind: "single",
    options: [
      { value: "gentle", label: "Gentle" },
      { value: "balanced", label: "Balanced" },
      { value: "direct", label: "Direct" }
    ]
  },
  {
    id: "humour",
    group: "persona",
    title: "How much humour?",
    help: "Jokes are always one tap away either way.",
    kind: "single",
    options: [
      { value: "often", label: "Often" },
      { value: "sometimes", label: "Sometimes" },
      { value: "rarely", label: "Rarely" }
    ]
  },
  {
    id: "formality",
    group: "persona",
    title: "How formal?",
    help: "Casual first names, friendly professional, or polished.",
    kind: "single",
    options: [
      { value: "casual", label: "Casual" },
      { value: "friendly", label: "Friendly" },
      { value: "formal", label: "Formal" }
    ]
  },
  {
    id: "dayStart",
    group: "routine",
    title: "When does your workday usually start?",
    help: "Interval reminders only fire inside your active hours.",
    kind: "single",
    options: timeOptions(5, 11)
  },
  {
    id: "dayEnd",
    group: "routine",
    title: "When does it usually end?",
    help: "Wind-down and the Recap anchor to this window.",
    kind: "single",
    options: timeOptions(16, 23)
  },
  {
    id: "breaks",
    group: "routine",
    title: "How do breaks fit your day?",
    help: "Used to space check-ins kindly, never as a score.",
    kind: "single",
    options: [
      { value: "regular", label: "Short breaks regularly" },
      { value: "few", label: "A few long breaks" },
      { value: "flexible", label: "My day flexes a lot" }
    ]
  },
  {
    id: "meals",
    group: "routine",
    title: "Which meals should Mate check in on?",
    help: "Pick any. Times are sensible defaults you can edit.",
    kind: "multi",
    options: [
      { value: "breakfast", label: "Breakfast" },
      { value: "lunch", label: "Lunch" },
      { value: "dinner", label: "Dinner" },
      { value: "snacks", label: "Afternoon snack" }
    ]
  },
  {
    id: "windDown",
    group: "routine",
    title: "When is wind-down, and your daily Recap?",
    help: "The sleepy cue starts here. Recap pop waits for you.",
    kind: "single",
    options: timeOptions(19, 23)
  },
  {
    id: "medicationTimes",
    group: "routine",
    title: "Medication cue times?",
    help: "Only if you want cues. Mate never tracks doses. Skip is fine.",
    kind: "multi",
    options: [
      { value: "morning", label: "Morning" },
      { value: "evening", label: "Evening" },
      { value: "none", label: "Skip \u2014 no medication cues" }
    ]
  },
  {
    id: "hydrationFood",
    group: "categories",
    title: "Body basics to include",
    help: "Hydration and food pass unnoticed in hyperfocus.",
    kind: "multi",
    options: [
      { value: "water", label: "Water check-ins" },
      { value: "food", label: "Meal check-ins" },
      { value: "hygiene", label: "Morning/evening hygiene anchors" }
    ]
  },
  {
    id: "bodyBreaks",
    group: "categories",
    title: "Body breaks to include",
    help: "Gentle nudges before urgent signals win.",
    kind: "multi",
    options: [
      { value: "biobreak", label: "Bathroom breaks" },
      { value: "posture", label: "Posture and shoulder drops" },
      { value: "eyes", label: "Eye strain resets" }
    ]
  },
  {
    id: "transitions",
    group: "categories",
    title: "Time and transitions",
    help: "A visible clock for time blindness, without panic alarms.",
    kind: "multi",
    options: [
      { value: "focus", label: "Focus time-block check-ins" },
      { value: "countdowns", label: "Manual event countdowns (T-15/T-5)" }
    ]
  },
  {
    id: "chores",
    group: "categories",
    title: "Chores and out-of-sight timers",
    help: "Laundry, microwave, hot drinks \u2014 things easy to forget.",
    kind: "multi",
    options: [{ value: "timers", label: "One-off appliance and chore timers" }]
  },
  {
    id: "messagesMeds",
    group: "categories",
    title: "Messages and daily cues",
    help: "End-of-day unanswered-message prompt and medication cues.",
    kind: "multi",
    options: [
      { value: "messages", label: "Unanswered messages prompt" },
      { value: "medication", label: "Medication cue times" }
    ]
  },
  {
    id: "resetTools",
    group: "categories",
    title: "Unstuck and reset tools",
    help: "For task paralysis, tension, and decision knots.",
    kind: "multi",
    options: [
      { value: "stuck", label: "Stuck button and 2-minute micro-step" },
      { value: "reset", label: "Breathing and sensory reset prompts" }
    ]
  },
  {
    id: "capture",
    group: "categories",
    title: "Capture without derailing",
    help: "Random thoughts get parked, not chased.",
    kind: "multi",
    options: [
      { value: "braindump", label: "Brain Dump quick capture" },
      { value: "pinnedgoal", label: "Pinned goal bubble" }
    ]
  },
  {
    id: "dayend",
    group: "categories",
    title: "End-of-day bundle",
    help: "Desk sweep and wrap-up inside the Recap pop.",
    kind: "multi",
    options: [{ value: "dayend", label: "Desk sweep and wrap-up prompt" }]
  },
  {
    id: "animation",
    group: "sensory",
    title: "Animation level",
    help: "Expression Cues can be lively, gentle, or still icons.",
    kind: "single",
    options: [
      { value: "full", label: "Full \u2014 bounces included" },
      { value: "gentle", label: "Gentle \u2014 fades and small moves" },
      { value: "off", label: "Off \u2014 static icons only" }
    ]
  },
  {
    id: "voice",
    group: "sensory",
    title: "Voice check-ins",
    help: "OpenChamber exposes no extension voice API yet, so this reserves the toggle. Text pops always work.",
    kind: "single",
    options: [
      { value: "off", label: "Text only for now" },
      { value: "on", label: "Yes, when the host API exists" }
    ]
  },
  {
    id: "music",
    group: "sensory",
    title: "Lofi music with Mate?",
    help: "Nightwave Plaza stream, manual play only, never autoplay.",
    kind: "single",
    options: [
      { value: "manual", label: "Yes, manual play/stop" },
      { value: "off", label: "No music" }
    ]
  },
  {
    id: "popup",
    group: "sensory",
    title: "Reminder pop style",
    help: "Fade in softly, or pop in with a small bounce.",
    kind: "single",
    options: [
      { value: "fade", label: "Fade in softly" },
      { value: "pop", label: "Pop in gently" }
    ]
  }
];
var RULES = [
  {
    id: "focus",
    category: "transitions",
    kind: "interval",
    intervalMin: 50,
    offsetMin: 0,
    cue: "reminder",
    label: "Focus check-in",
    popText: "Quick focus check: are you still on the task you meant, or in a rabbit hole? No judgement either way."
  },
  {
    id: "posture",
    category: "posture",
    kind: "interval",
    intervalMin: 50,
    offsetMin: 10,
    cue: "stretch",
    label: "Posture and eyes",
    popText: "Drop your shoulders, unclench your jaw, and look far away for 20 seconds."
  },
  {
    id: "water",
    category: "water",
    kind: "interval",
    intervalMin: 120,
    offsetMin: 0,
    cue: "water",
    label: "Water",
    popText: "Time for water. Have a few sips with me."
  },
  {
    id: "biobreak",
    category: "biobreak",
    kind: "interval",
    intervalMin: 120,
    offsetMin: 30,
    cue: "reminder",
    label: "Bio break",
    popText: "Bio break: bathroom, refill your water, stretch \u2014 two minutes away from the screen."
  }
];
var SNOOZE_OPTIONS = [
  { id: "10m", label: "10 minutes", ms: 10 * 6e4 },
  { id: "30m", label: "30 minutes", ms: 30 * 6e4 },
  { id: "1h", label: "1 hour", ms: 36e5 },
  { id: "3h", label: "3 hours", ms: 3 * 36e5 },
  { id: "6h", label: "6 hours", ms: 6 * 36e5 },
  { id: "8h", label: "8 hours", ms: 8 * 36e5 },
  { id: "indefinite", label: "Until further notice", ms: null }
];
var EXPANSION_ACTIONS = [
  "show-pop",
  "tell-joke",
  "play-music",
  "stop-music",
  "set-cue"
];
var CUE_NAMES = [
  "idle",
  "thinking",
  "joke",
  "sleepy",
  "reminder",
  "celebrate",
  "breathing",
  "water",
  "food",
  "stretch"
];

// src/core/engine.ts
var MIN_MS = 6e4;
function parseTimeToMinutes(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}
function dayKey(ts) {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
function minutesOfDay(ts) {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}
function isActiveMinute(min, start, end) {
  if (end <= start) return min >= start || min < end;
  return min >= start && min < end;
}
function parseSnoozeOption(id, now) {
  const opt = SNOOZE_OPTIONS.find((o) => o.id === id);
  if (!opt) return null;
  if (opt.ms === null) return { until: "indefinite" };
  return { until: now + opt.ms };
}
function cloneState(state) {
  return structuredClone(state);
}
function ruleIntervalMs(rule, settings) {
  const custom = settings.intervals[rule.id];
  const minutes = typeof custom === "number" && custom > 0 ? custom : rule.intervalMin;
  return minutes * MIN_MS;
}
function ruleEnabled(rule, settings) {
  return !settings.exited && settings.categories[rule.category] === true;
}
function ensureRuleNextDue(stateIn, settings, now) {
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
function advanceAligned(nextDue, intervalMs, now) {
  if (nextDue > now) return nextDue;
  const steps = Math.floor((now - nextDue) / intervalMs) + 1;
  return nextDue + steps * intervalMs;
}
function logEvent(state, ts, type, text) {
  state.dayLog.push({ id: `log-${ts}-${state.dayLog.length}`, ts, type, text });
  if (state.dayLog.length > 5e3) {
    state.dayLog.splice(0, state.dayLog.length - 5e3);
  }
}
function addPending(state, fired, entry) {
  if (state.pending.some((p) => p.refId === entry.refId)) return null;
  const full = { ...entry, id: `${entry.refId}@${entry.firedAt}` };
  state.pending.push(full);
  fired.push(full);
  return full;
}
function applyTick(stateIn, settings, now) {
  let state = ensureRuleNextDue(stateIn, settings, now);
  const fired = [];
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
        firedAt: now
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
      firedAt: now
    });
    if (added) logEvent(state, now, "fired", item.text);
  }
  for (const timer of state.timers) {
    if (timer.status !== "active") continue;
    if (timer.kind === "event") {
      const eventAt = timer.endsAt;
      if (!timer.fired15 && now >= eventAt - 15 * MIN_MS) {
        timer.fired15 = true;
        const added2 = addPending(state, fired, {
          kind: "event",
          refId: `timer:${timer.id}:15`,
          text: `${timer.label} starts in 15 minutes. Start wrapping up and grab what you need.`,
          cue: "reminder",
          firedAt: now
        });
        if (added2) logEvent(state, now, "fired", `${timer.label} in 15 minutes`);
      }
      if (!timer.fired5 && now >= eventAt - 5 * MIN_MS) {
        timer.fired5 = true;
        const added2 = addPending(state, fired, {
          kind: "event",
          refId: `timer:${timer.id}:5`,
          text: `${timer.label} starts in 5 minutes. Time to head out.`,
          cue: "reminder",
          firedAt: now
        });
        if (added2) logEvent(state, now, "fired", `${timer.label} in 5 minutes`);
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
      firedAt: now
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
          fired5: false
        });
      }
    }
  }
  const fireAnchor = (key, due, text, cue) => {
    if (!due) return;
    const stamp = `${today}:${key}`;
    if (state.anchorFired[stamp]) return;
    state.anchorFired[stamp] = true;
    const added = addPending(state, fired, {
      kind: "anchor",
      refId: `anchor:${key}:${today}`,
      text,
      cue,
      firedAt: now
    });
    if (added) logEvent(state, now, "fired", text);
  };
  if (settings.categories.food && active) {
    for (const min of settings.mealTimesMin) {
      fireAnchor(
        `meal-${min}`,
        nowMin >= min,
        "Meal check: have you had food or a drink with protein since your last meal window?",
        "food"
      );
    }
  }
  if (settings.categories.medication) {
    for (const min of settings.medicationTimesMin) {
      fireAnchor(
        `med-${min}`,
        nowMin >= min,
        "Medication cue you set for this time. No tracking, just the nudge.",
        "reminder"
      );
    }
  }
  if (settings.categories.hygiene && active) {
    fireAnchor(
      "hygiene-morning",
      nowMin >= settings.activeStartMin,
      "Morning hygiene anchor: teeth, face, shower \u2014 whichever matters today.",
      "reminder"
    );
    fireAnchor(
      "hygiene-evening",
      nowMin >= settings.activeEndMin - 30,
      "Evening hygiene anchor before wind-down.",
      "sleepy"
    );
  }
  if (nowMin >= settings.recapTimeMin && state.lastRecapDate !== today && !state.pending.some((p) => p.kind === "recap")) {
    const added = addPending(state, fired, {
      kind: "recap",
      refId: `recap:${today}`,
      text: "Your day is in the Day Log. Ready for your Recap and end-of-day bundle?",
      cue: "celebrate",
      firedAt: now
    });
    if (added) logEvent(state, now, "recap-due", "Recap due");
  }
  state = state;
  return { state, fired };
}
function actOnPending(stateIn, pendingId, action, now, snoozeMs) {
  const state = cloneState(stateIn);
  const index = state.pending.findIndex((p) => p.id === pendingId);
  if (index < 0) return state;
  const entry = state.pending[index];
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
  if (entry.kind === "item") {
    const item = state.items.find((i) => `item:${i.id}` === entry.refId);
    if (item) {
      item.snoozedUntil = snoozeMs === "indefinite" || snoozeMs === null ? "indefinite" : now + snoozeMs;
    }
  } else if (entry.kind === "rule") {
    const delay = snoozeMs === "indefinite" || snoozeMs === null ? 365 * 24 * 36e5 : snoozeMs;
    state.nextDue[entry.refId] = now + delay;
  }
  logEvent(state, now, "snoozed", entry.text);
  return state;
}
function validateExpansion(input) {
  const reasons = [];
  if (!input || typeof input !== "object") return { ok: false, reasons: ["not an object"] };
  const obj = input;
  const id = typeof obj["id"] === "string" ? obj["id"] : "";
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) reasons.push("bad id");
  const name = typeof obj["name"] === "string" ? obj["name"].trim() : "";
  if (name.length < 1 || name.length > 60) reasons.push("bad name");
  let trigger = null;
  const rawTrigger = obj["trigger"];
  if (rawTrigger && typeof rawTrigger === "object") {
    const t = rawTrigger;
    if (t["type"] === "interval") {
      const minutes = t["minutes"];
      if (typeof minutes === "number" && Number.isInteger(minutes) && minutes >= 5 && minutes <= 1440) {
        trigger = { type: "interval", minutes };
      } else reasons.push("bad interval minutes");
    } else if (t["type"] === "times") {
      const times = t["times"];
      if (Array.isArray(times) && times.length >= 1 && times.length <= 8 && times.every((x) => typeof x === "string" && parseTimeToMinutes(x) !== null)) {
        trigger = { type: "times", times };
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
  const cue = CUE_NAMES.includes(cueRaw) ? cueRaw : null;
  if (!cue) reasons.push("bad cue");
  const message = typeof obj["message"] === "string" ? obj["message"].trim() : "";
  if (message.length < 1 || message.length > 280) reasons.push("bad message");
  const actionsRaw = obj["actions"];
  let actions = [];
  if (Array.isArray(actionsRaw) && actionsRaw.length >= 1 && actionsRaw.length <= 4) {
    actions = actionsRaw.filter((a) => typeof a === "string");
    if (actions.length !== actionsRaw.length || actions.some((a) => !EXPANSION_ACTIONS.includes(a)) || new Set(actions).size !== actions.length) {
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
      enabled: obj["enabled"] !== false
    }
  };
}
function instructionsText(expansions) {
  const enabled = expansions.filter((e) => e.enabled);
  const lines = [
    "Chamber Mate is active in this OpenChamber workspace.",
    "Mate is the user's local companion: reminders, remembered items, and a daily Recap. Its schedule is internal; do not duplicate its pops in chat.",
    "Capability Expansion contract v1 (data only, user-approved in the Mate panel): JSON with id (kebab), name, trigger {type:interval,minutes 5-1440} | {type:times,times:[HH:MM]} | {type:manual}, cue (idle|thinking|joke|sleepy|reminder|celebrate|breathing|water|food|stretch), message (1-280 chars), actions subset of [show-pop,tell-joke,play-music,stop-music,set-cue], enabled boolean.",
    "To propose an expansion, reply with a fenced block: ```mate-expansion { ... } ``` and nothing else executes it; the user approves in the panel. Never claim an expansion is active without approval.",
    "Tone rules from the user's Persona apply to Mate only. Never give medical advice or diagnoses."
  ];
  if (enabled.length > 0) {
    lines.push("Active expansions:");
    for (const e of enabled) {
      const trig = e.trigger.type === "interval" ? `every ${e.trigger.minutes}m` : e.trigger.type === "times" ? `at ${e.trigger.times.join(", ")}` : "manual";
      lines.push(`- ${e.name} (${trig}): ${e.message}`);
    }
  }
  const text = lines.join("\n");
  return text.length <= 4096 ? text : text.slice(0, 4096);
}
function emptyState() {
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
    pinnedGoal: null
  };
}

// src/service/store.ts
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
function defaults() {
  return { state: emptyState(), settings: null };
}
var MateStore = class {
  file;
  constructor(dir) {
    this.file = path.join(dir, "chamber-mate-state.json");
  }
  async load() {
    try {
      const parsed = JSON.parse(await readFile(this.file, "utf8"));
      if (!parsed.state || parsed.state.version !== 1 || !Array.isArray(parsed.state.items) || !Array.isArray(parsed.state.pending) || !Array.isArray(parsed.state.dayLog)) {
        return defaults();
      }
      return {
        state: { ...emptyState(), ...parsed.state },
        settings: parsed.settings ?? null
      };
    } catch {
      return defaults();
    }
  }
  async save(state, settings) {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp-${process.pid}`;
    await writeFile(tmp, JSON.stringify({ version: 1, state, settings }));
    await rename(tmp, this.file);
  }
};

// src/service/main.ts
var MAX_BODY_BYTES = 2 * 1024 * 1024;
var DAYLOG_RESPONSE_LIMIT = 300;
function writeJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}
async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) throw new Error("request body too large");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}
function parseJsonBody(text) {
  if (!text.trim()) return {};
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("body must be a JSON object");
  }
  return parsed;
}
function responseState(state) {
  return { ...state, dayLog: state.dayLog.slice(-DAYLOG_RESPONSE_LIMIT) };
}
function createMateService(options) {
  const store = options.store;
  const token = options.token ?? null;
  const hostApi = options.hostApi ?? null;
  const nowFn = options.now ?? Date.now;
  let server;
  let port = options.port ?? 0;
  async function transact(fn) {
    const stored = await store.load();
    const ctx = { state: stored.state, settings: stored.settings };
    const result = await fn(ctx);
    await store.save(ctx.state, ctx.settings);
    return { result, stored: { state: ctx.state, settings: ctx.settings } };
  }
  async function emitPending() {
    if (!hostApi) return;
    try {
      const { state } = await store.load();
      await hostApi.emit("mate:pending", { count: state.pending.length });
    } catch {
    }
  }
  async function pushInstructions() {
    if (!hostApi) return;
    try {
      const { state } = await store.load();
      await hostApi.setInstructions(null, instructionsText(state.expansions));
    } catch {
    }
  }
  async function doTick(at) {
    const { stored } = await transact((ctx) => {
      if (!ctx.settings) return 0;
      const result = applyTick(ctx.state, ctx.settings, at);
      ctx.state = result.state;
      return result.fired.length;
    });
    await emitPending();
    return responseState(stored.state);
  }
  async function handle(request, response) {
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
      const settings = body["settings"];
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
        nextDueAt: now + 30 * 6e4,
        snoozedUntil: null,
        status: "pending",
        quick: body["quick"] === true
      };
      await transact((ctx) => {
        ctx.state.items.push(item);
        ctx.state.dayLog.push({
          id: `log-${now}-${ctx.state.dayLog.length}`,
          ts: now,
          type: "item-created",
          text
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
          text: item.text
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
      let snoozeMs = null;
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
      let endsAt;
      if (kind === "event") {
        endsAt = typeof body["eventAt"] === "number" ? body["eventAt"] : now;
      } else {
        const minutes = typeof body["minutes"] === "number" ? body["minutes"] : 5;
        endsAt = now + Math.max(1, Math.min(minutes, 24 * 60)) * 6e4;
      }
      const timer = {
        id: randomUUID(),
        label,
        kind,
        createdAt: now,
        endsAt,
        status: "active",
        followUpMinutes: typeof body["followUpMinutes"] === "number" ? body["followUpMinutes"] : null,
        fired15: false,
        fired5: false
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
            text: timer.label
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
          const e = raw;
          const type = typeof e["type"] === "string" ? e["type"].slice(0, 60) : "event";
          const text = typeof e["text"] === "string" ? e["text"].slice(0, 2e3) : "";
          ctx.state.dayLog.push({
            id: `log-${now}-${ctx.state.dayLog.length}`,
            ts: now,
            type,
            text
          });
        }
        if (ctx.state.dayLog.length > 5e3) {
          ctx.state.dayLog.splice(0, ctx.state.dayLog.length - 5e3);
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
      const goal = typeof body["goal"] === "string" && body["goal"].trim() ? body["goal"].trim().slice(0, 200) : null;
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
        handle(request, response).catch((error) => {
          const message = error instanceof Error ? error.message : "service error";
          if (!response.headersSent) {
            writeJson(response, 500, { code: "SERVICE_ERROR", message });
          } else {
            response.end();
          }
        });
      });
      await new Promise((resolve, reject) => {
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
      server = void 0;
      await new Promise((resolve, reject) => {
        active.close((error) => error ? reject(error) : resolve());
      });
    }
  };
}
var entrypoint = process.argv[1];
if (entrypoint && fileURLToPath(import.meta.url) === entrypoint) {
  const dataDir = process.env["OPENCHAMBER_SERVICE_DATA_DIR"] ?? path2.join(tmpdir(), "chamber-mate-service-data");
  const rawPort = process.env["OPENCHAMBER_SERVICE_PORT"];
  const parsedPort = rawPort ? Number(rawPort) : 0;
  let hostApi = null;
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
    port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 0
  });
  service.start().catch((error) => {
    console.error(error instanceof Error ? error.message : "Unable to start Chamber Mate service");
    process.exitCode = 1;
  });
}
export {
  createMateService
};
