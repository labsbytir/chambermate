import { connectHost, type JsonValue } from "@openchamber/sdk";
import { applyHostReady } from "@openchamber/sdk/ui";

import {
  AVATAR_STYLES,
  PERSONA_ENUMS,
  QUIZ_QUESTIONS,
  SNOOZE_OPTIONS,
  type QuizQuestion,
} from "../core/catalog.ts";
import {
  actOnPending,
  coinFlip,
  dayKey,
  defaultsFromAnswers,
  fallbackPersona,
  hashSeed,
  minutesToTime,
  nextJoke,
  parseExpansionProposal,
  parseRememberIntent,
  parseTimeToMinutes,
  validateExpansion,
  validatePersonaDraft,
  validateSettings,
} from "../core/engine.ts";
import type {
  CueName,
  Expansion,
  MateSettings,
  MateState,
  PendingEntry,
  Persona,
  QuizAnswers,
} from "../core/types.ts";
import { cueSvg, sanitizeSvg } from "./cues.ts";
import jokesData from "./jokes.json" with { type: "json" };

const JOKES = (jokesData as { jokes: { setup: string; punchline: string }[] })
  .jokes;
const PLAZA_MP3 = "https://radio.plaza.one/mp3";
const PLAZA_HOME = "https://plaza.one";
const UPSTREAM_OVERLAY_URL =
  "https://github.com/labsbytir/chambermate/issues/1";
const UPSTREAM_VOICE_URL = "https://github.com/labsbytir/chambermate/issues/2";

const KEYS = {
  settings: "mate.settings.v1",
  persona: "mate.persona.v1",
  avatar: "mate.avatar.v1",
  answers: "mate.quiz.v1",
  chat: "mate.chat.v1",
  jokeUsed: "mate.jokes.v1",
} as const;

interface AvatarState {
  style: string;
  seed: string;
  svg: string;
  license: string;
}

let warnedStoreWarning = false;

const host = connectHost();

let surface = "panel";
let booted = false;
let settings: MateSettings | null = null;
let persona: Persona | null = null;
let avatar: AvatarState | null = null;
let answers: QuizAnswers = {};
let chat: { role: string; text: string }[] = [];
let jokeUsed: string[] = [];
let svcState: MateState | null = null;
let serviceOk = false;
let currentCue: CueName = "idle";
let cueTimer: ReturnType<typeof setTimeout> | null = null;
let popTimer: ReturnType<typeof setTimeout> | null = null;
let popExpanded = true;
let pendingProposal: Expansion | null = null;
let audioEl: HTMLAudioElement | null = null;
let musicPlaying = false;
let editingItemId: string | null = null;
let eraseArmed = false;
let retakeArmed = false;

function appRoot(): HTMLElement {
  const root = document.getElementById("app");
  if (!root) throw new Error("missing #app");
  return root;
}

function h(
  tag: string,
  attrs: Record<string, string | boolean> = {},
  ...children: (string | Node)[]
): HTMLElement {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false) continue;
    if (key === "class") el.className = String(value);
    else if (value === true) el.setAttribute(key, "");
    else el.setAttribute(key, String(value));
  }
  for (const child of children) {
    el.append(child);
  }
  return el;
}

function button(
  label: string,
  onClick: () => void,
  className = "cm-btn"
): HTMLButtonElement {
  const btn = h(
    "button",
    { class: className, type: "button" },
    label
  ) as HTMLButtonElement;
  btn.addEventListener("click", () => {
    void Promise.resolve()
      .then(onClick)
      .catch((error: unknown) => {
        void toast(
          "error",
          `Something went wrong: ${error instanceof Error ? error.message : String(error)}`
        );
      });
  });
  return btn;
}

async function toast(
  kind: "info" | "success" | "error",
  message: string
): Promise<void> {
  try {
    await host.toast({ kind, message });
  } catch {
    // Toast is decorative; panel text still shows the outcome.
  }
}

async function loadJson<T>(key: string): Promise<T | undefined> {
  try {
    return (await host.storage.get(key)) as unknown as T | undefined;
  } catch {
    return undefined;
  }
}

async function saveJson(key: string, value: unknown): Promise<void> {
  try {
    await host.storage.set(key, value as JsonValue);
  } catch {
    // In-memory state already holds the value; a hostless frame or a
    // quota rejection must not stall the flow that triggered the save.
  }
}

async function svc<T = unknown>(
  method: "GET" | "POST",
  path: string,
  body?: unknown
): Promise<T> {
  const result = await host.serviceRequest({
    method,
    path,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (result.status >= 400) {
    throw new Error(
      `service ${method} ${path} answered ${result.status}: ${result.body}`
    );
  }
  return (result.body ? JSON.parse(result.body) : undefined) as T;
}

async function logEvents(
  events: { type: string; text: string }[]
): Promise<void> {
  if (!serviceOk || events.length === 0) return;
  try {
    await svc("POST", "/log", { events });
  } catch {
    // Logging is best-effort against the local helper.
  }
}

async function refreshServiceState(): Promise<void> {
  try {
    const loaded = await svc<{
      state: MateState;
      settings: MateSettings | null;
      warning?: string | null;
    }>("GET", "/state");
    svcState = loaded.state;
    serviceOk = true;
    if (loaded.warning && !warnedStoreWarning) {
      warnedStoreWarning = true;
      await toast("error", `Chamber Mate service: ${loaded.warning}`);
    }
    // Panel settings are the source of truth; push on any divergence,
    // not only when the service copy is missing.
    if (
      settings &&
      JSON.stringify(loaded.settings) !== JSON.stringify(settings)
    ) {
      try {
        svcState = await svc<MateState>("POST", "/settings", { settings });
      } catch {
        serviceOk = false;
      }
    }
  } catch {
    serviceOk = false;
  }
  await syncBadge();
}

async function syncBadge(): Promise<void> {
  try {
    const count = svcState?.pending.length ?? 0;
    await host.setBadge(count > 0 ? count : null);
  } catch {
    // Badge is decorative.
  }
}

async function saveSettings(next: MateSettings): Promise<void> {
  settings = next;
  document.body.dataset.anim = next.sensory.animation;
  document.body.dataset.popup = next.sensory.popupIntensity;
  await saveJson(KEYS.settings, next);
  try {
    const state = await svc<MateState>("POST", "/settings", {
      settings: next,
    });
    svcState = state;
    serviceOk = true;
  } catch {
    serviceOk = false;
  }
}

function idleCue(): CueName {
  if (!settings) return "idle";
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  if (mins >= settings.recapTimeMin || mins >= 22 * 60) return "sleepy";
  return "idle";
}

function setCue(name: CueName, holdMs = 4500): void {
  currentCue = name;
  document.querySelectorAll<HTMLElement>(".cm-cue-layer").forEach((layer) => {
    layer.dataset.cue = name;
    layer.innerHTML = cueSvg(name);
  });
  const status = document.getElementById("cm-cue-status");
  if (status) status.textContent = cueStatusText(name);
  if (cueTimer) clearTimeout(cueTimer);
  if (name !== "idle") {
    cueTimer = setTimeout(() => setCue(idleCue(), 0), holdMs);
  }
}

function cueStatusText(name: CueName): string {
  switch (name) {
    case "thinking":
      return "Thinking…";
    case "joke":
      return "A joke for you";
    case "sleepy":
      return "Sleepy — wind-down soon";
    case "reminder":
      return "A gentle nudge for you";
    case "celebrate":
      return "Nice — marked done";
    case "breathing":
      return "Breathe with me";
    case "water":
      return "Water time";
    case "food":
      return "Meal check";
    case "stretch":
      return "Stretch and look far away";
    case "idle":
      return persona ? `${persona.name} is here with you` : "Chamber Mate";
  }
  return "";
}

function avatarWrap(small = false): HTMLElement {
  const wrap = h("div", {
    class: `cm-avatar-wrap${small ? " cm-avatar-small" : ""}`,
    role: "img",
    "aria-label": persona
      ? `${persona.name}, your Chamber Mate guide`
      : "Chamber Mate",
  });
  const circle = h("div", { class: "cm-avatar-circle" });
  if (avatar?.svg) {
    circle.innerHTML = sanitizeSvg(avatar.svg);
  } else {
    circle.append(
      h(
        "span",
        { class: "cm-avatar-initial" },
        persona?.name?.slice(0, 1) ?? "M"
      )
    );
  }
  const layer = h("div", {
    class: "cm-cue-layer cm-anim",
    "data-cue": currentCue,
  });
  layer.innerHTML = cueSvg(currentCue);
  wrap.append(circle, layer);
  return wrap;
}

const executedExpansions = new Set<string>();

async function executeExpansionEntry(entry: PendingEntry): Promise<void> {
  if (executedExpansions.has(entry.id)) return;
  executedExpansions.add(entry.id);
  for (const action of entry.actions ?? []) {
    if (action === "tell-joke") {
      await tellJoke();
    } else if (action === "play-music") {
      if (settings?.musicEnabled && !musicPlaying) await toggleMusic();
    } else if (action === "stop-music") {
      if (musicPlaying) await toggleMusic();
    } else if (action === "set-cue") {
      setCue(entry.cue, 6000);
    }
    // "show-pop" is the Pending pop itself.
  }
}

async function executeNewExpansions(): Promise<void> {
  for (const entry of svcState?.pending ?? []) {
    if (entry.kind === "expansion") {
      await executeExpansionEntry(entry);
    }
  }
  const live = new Set((svcState?.pending ?? []).map((p) => p.id));
  for (const id of [...executedExpansions]) {
    if (!live.has(id)) executedExpansions.delete(id);
  }
}

async function actPending(
  entry: PendingEntry,
  action: "done" | "dismiss" | "snooze",
  snoozeOption?: string
): Promise<void> {
  if (!serviceOk) {
    await toast(
      "error",
      "Local helper unavailable — approve Chamber Mate service in Settings → Extensions."
    );
    return;
  }
  try {
    svcState = await svc<MateState>("POST", "/pending/action", {
      pendingId: entry.id,
      action,
      snoozeOption,
    });
  } catch (error) {
    await toast(
      "error",
      `Could not update reminder: ${error instanceof Error ? error.message : String(error)}`
    );
    return;
  }
  await syncBadge();
  executedExpansions.delete(entry.id);
  if (action === "done") setCue("celebrate");
  popExpanded = false;
  if (popTimer) clearTimeout(popTimer);
  renderPendingSlots();
  if (surface === "panel") renderPanelDynamic();
}

function pendingCard(entry: PendingEntry): HTMLElement {
  const card = h("div", { class: "cm-pop-item" });
  card.append(h("div", {}, entry.text));
  const actions = h("div", { class: "cm-snooze-row" });
  actions.append(
    button(
      "Done",
      () => actPending(entry, "done"),
      "cm-btn cm-btn-primary cm-btn-small"
    ),
    button("Dismiss", () => actPending(entry, "dismiss"), "cm-btn cm-btn-small")
  );
  if (entry.kind === "recap") {
    actions.append(
      button("Write my Recap", () => writeRecap(entry), "cm-btn cm-btn-small")
    );
  }
  const select = h("select", {
    class: "cm-select",
    "aria-label": "Snooze duration",
  }) as HTMLSelectElement;
  for (const opt of SNOOZE_OPTIONS) {
    const o = h("option", { value: opt.id }, opt.label) as HTMLOptionElement;
    select.append(o);
  }
  select.value = "10m";
  actions.append(
    select,
    button(
      "Snooze",
      () => actPending(entry, "snooze", select.value),
      "cm-btn cm-btn-small"
    )
  );
  card.append(actions);
  return card;
}

function renderPendingInto(container: HTMLElement): void {
  container.replaceChildren();
  const pending = svcState?.pending ?? [];
  if (!settings) return;
  if (pending.length === 0) {
    container.append(
      h(
        "p",
        { class: "cm-muted" },
        "Nothing waiting. Mate will pop up here when something is due."
      )
    );
    return;
  }
  if (!popExpanded && surface === "panel") {
    const summary = h("div", { class: "cm-pop" });
    const open = button(
      `Show ${pending.length} waiting item${pending.length === 1 ? "" : "s"}`,
      () => {
        popExpanded = true;
        schedulePopCollapse();
        renderPendingSlots();
      },
      "cm-btn cm-btn-primary cm-btn-small"
    );
    summary.append(
      open,
      h("span", { class: "cm-badge" }, String(pending.length))
    );
    container.append(summary);
    return;
  }
  const pop = h("div", { class: "cm-pop" });
  pop.addEventListener("mouseenter", () => {
    popHold = true;
    if (popTimer) clearTimeout(popTimer);
  });
  pop.addEventListener("mouseleave", () => {
    popHold = false;
    if (!pop.contains(document.activeElement)) schedulePopCollapse();
  });
  pop.addEventListener("focusin", () => {
    popHold = true;
    if (popTimer) clearTimeout(popTimer);
  });
  pop.addEventListener("focusout", (event) => {
    const next = (event as FocusEvent).relatedTarget as Node | null;
    if (next && pop.contains(next)) return;
    popHold = false;
    schedulePopCollapse();
  });
  pop.append(
    h(
      "strong",
      {},
      `${persona?.name ?? "Mate"} has ${pending.length} thing${pending.length === 1 ? "" : "s"} for you`
    )
  );
  for (const entry of pending) {
    pop.append(pendingCard(entry));
  }
  container.append(pop);
}

let popHold = false;

function schedulePopCollapse(): void {
  if (popTimer) clearTimeout(popTimer);
  if (popHold) return;
  popTimer = setTimeout(() => {
    if (popHold) return;
    popExpanded = false;
    renderPendingSlots();
  }, 10_000);
}

function renderPendingSlots(): void {
  document
    .querySelectorAll<HTMLElement>("[data-pending-slot]")
    .forEach((slot) => {
      renderPendingInto(slot);
    });
}

function syncMusicUi(): void {
  document
    .querySelectorAll<HTMLElement>("[data-music-toggle]")
    .forEach((el) => {
      el.textContent = musicPlaying ? "Stop Plaza" : "Play Plaza lofi";
    });
}

function ensureAudio(): HTMLAudioElement {
  if (!audioEl) {
    audioEl = document.createElement("audio");
    audioEl.src = PLAZA_MP3;
    audioEl.preload = "none";
    audioEl.volume = settings?.musicVolume ?? 0.7;
    audioEl.addEventListener("ended", () => {
      musicPlaying = false;
      syncMusicUi();
    });
    audioEl.addEventListener("error", () => {
      const wasPlaying = musicPlaying;
      musicPlaying = false;
      syncMusicUi();
      if (wasPlaying) {
        void toast(
          "error",
          "Plaza stream stopped (network or host playback limit)."
        );
      }
    });
  }
  return audioEl;
}

async function toggleMusic(): Promise<void> {
  const audio = ensureAudio();
  if (musicPlaying) {
    audio.pause();
    musicPlaying = false;
    await logEvents([{ type: "music-stopped", text: "Plaza stopped" }]);
  } else {
    try {
      await audio.play();
      musicPlaying = true;
      await logEvents([{ type: "music-started", text: "Plaza started" }]);
    } catch (error) {
      await toast(
        "error",
        `Plaza could not start here (${error instanceof Error ? error.message : String(error)}). Try again from the panel on desktop web.`
      );
      return;
    }
  }
  syncMusicUi();
}

async function tellJoke(target?: HTMLElement): Promise<void> {
  const picked = nextJoke(JOKES, jokeUsed);
  if (!picked) return;
  jokeUsed = picked.usedIds;
  await saveJson(KEYS.jokeUsed, jokeUsed);
  setCue("joke", 6000);
  const text = `${picked.joke.setup} ${picked.joke.punchline}`;
  await logEvents([{ type: "joke-told", text }]);
  if (target) {
    target.replaceChildren();
    target.append(h("p", {}, picked.joke.setup));
    const punch = h("p", {}, "…");
    target.append(punch);
    setTimeout(() => {
      punch.textContent = picked.joke.punchline;
    }, 1400);
    document.body.dataset.anim = settings?.sensory.animation ?? "gentle";
  }
}

async function writeRecap(entry?: PendingEntry): Promise<void> {
  if (!serviceOk) {
    await toast(
      "error",
      "Local helper unavailable — the Recap needs the Day Log from the Chamber Mate service."
    );
    return;
  }
  setCue("thinking", 120_000);
  try {
    const today = dayKey(Date.now());
    const events = (svcState?.dayLog ?? []).filter(
      (e) => dayKey(e.ts) === today && e.type !== "recap"
    );
    const lines = events
      .slice(-200)
      .map((e) => `- ${e.type}: ${e.text}`)
      .join("\n")
      .slice(-12000);
    const result = await host.generate({
      system: [
        `You are ${persona?.name ?? "Chamber Mate"}, a ${persona?.tone ?? "gentle"} ${persona?.archetype ?? "guide"} companion for a person who identifies with autism and ADHD.`,
        "Write today's Recap, max 220 words. Structure: a short warm opening; a bullet list of DONE things first, from the events; one gentle line naming anything still Pending without shame; one tiny optional step for tomorrow." +
          (settings?.categories.messages
            ? " Include one gentle line prompting a check for messages read earlier but not yet replied to."
            : "") +
          (settings?.categories.dayend
            ? " End with a one-line desk-sweep prompt (cups and plates off the desk) under a Wrap-up heading."
            : ""),
        "Zero guilt. Celebrate small wins. No medical advice, diagnoses, or health claims. Never mention being a model. If there are no events, say the day is still being written and celebrate showing up.",
      ].join(" "),
      prompt: `Persona: ${persona?.narrative ?? ""}\n\nToday's Day Log events:\n${lines || "(no Mate events logged today yet)"}\n\nWrite the Recap now.`,
      maxOutputTokens: 500,
    });
    const text = result.text?.trim() ?? "";
    if (!text) throw new Error("empty Recap");
    await logEvents([{ type: "recap", text }]);
    await refreshServiceState();
    if (entry) {
      await actPending(entry, "done");
    } else {
      renderPanel();
    }
    setCue("celebrate", 6000);
  } catch (error) {
    setCue(idleCue(), 0);
    await toast(
      "error",
      `Recap failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

const CATEGORY_DEFS: {
  id: keyof MateSettings["categories"];
  label: string;
  help: string;
}[] = [
  {
    id: "water",
    label: "Water check-ins",
    help: "Every 1–3 hours inside active hours.",
  },
  {
    id: "food",
    label: "Meal check-ins",
    help: "At your meal windows from the quiz.",
  },
  {
    id: "hygiene",
    label: "Hygiene anchors",
    help: "Morning and evening gentle anchors.",
  },
  {
    id: "biobreak",
    label: "Bathroom breaks",
    help: "Before the urge gets urgent.",
  },
  {
    id: "posture",
    label: "Posture and eyes",
    help: "Shoulder drops and far-away looks.",
  },
  {
    id: "transitions",
    label: "Focus check-ins",
    help: "Every 25/50/90 minutes, your pick.",
  },
  {
    id: "timers",
    label: "Chore timers",
    help: "Laundry, microwave, hot drinks.",
  },
  {
    id: "messages",
    label: "Unanswered messages",
    help: "Gentle end-of-day prompt in the Recap.",
  },
  {
    id: "medication",
    label: "Medication cues",
    help: "Only times you set. Never dose tracking.",
  },
  {
    id: "stuckTools",
    label: "Unstuck tools",
    help: "Stuck button, coin flip, body doubling.",
  },
  {
    id: "capture",
    label: "Brain Dump and Pinned Goal",
    help: "Park thoughts without derailing.",
  },
  {
    id: "dayend",
    label: "End-of-day bundle",
    help: "Desk sweep inside the Recap pop.",
  },
];

function homeSection(): HTMLElement {
  const section = h("section", { class: "cm-card" });
  if (!settings || !persona) return section;
  const head = h("div", { class: "cm-home-head" });
  const textCol = h("div", {});
  textCol.append(
    h("h2", {}, persona.name),
    h("p", { class: "cm-muted" }, persona.narrative),
    h(
      "p",
      { id: "cm-cue-status", "aria-live": "polite" },
      cueStatusText(currentCue)
    )
  );
  head.append(avatarWrap(), textCol);
  section.append(head);

  if (svcState?.pinnedGoal) {
    section.append(
      h(
        "div",
        { class: "cm-bubble", style: "margin-top:10px" },
        `Now: ${svcState.pinnedGoal}`
      )
    );
  }

  const pendingSlot = h("div", {
    "data-pending-slot": "",
    "aria-live": "polite",
  });
  section.append(pendingSlot);

  const tools = h("div", {});
  tools.append(h("h3", {}, "Quick tools"));

  if (settings.categories.capture) {
    const dumpRow = h("div", { class: "cm-row" });
    const dumpInput = h("input", {
      class: "cm-input",
      placeholder: "Brain dump: park a thought…",
      "aria-label": "Brain dump",
      maxlength: "500",
    }) as HTMLInputElement;
    dumpRow.append(
      dumpInput,
      button(
        "Park it",
        async () => {
          const text = dumpInput.value.trim();
          if (!text || !serviceOk) return;
          await svc("POST", "/items", { text, quick: true });
          await refreshServiceState();
          renderPanel();
          await toast(
            "success",
            "Parked. Mate will resurface it every 30 minutes until Done or Snoozed."
          );
        },
        "cm-btn cm-btn-primary"
      )
    );
    const goalRow = h("div", { class: "cm-row" });
    const goalInput = h("input", {
      class: "cm-input",
      placeholder: "Pinned goal above Mate…",
      "aria-label": "Pinned goal",
      maxlength: "200",
    }) as HTMLInputElement;
    goalRow.append(
      goalInput,
      button("Pin goal", async () => {
        if (!serviceOk) return;
        svcState = await svc<MateState>("POST", "/pinned", {
          goal: goalInput.value,
        });
        renderPanel();
      }),
      button("Clear", async () => {
        if (!serviceOk) return;
        svcState = await svc<MateState>("POST", "/pinned", { goal: null });
        renderPanel();
      })
    );
    tools.append(dumpRow, h("div", { style: "height:8px" }), goalRow);
  }

  if (settings.categories.stuckTools) {
    const stuckSlot = h("div", {});
    const stuckBtn = button("I'm stuck — 2-minute step", () => {
      stuckSlot.replaceChildren();
      const stepInput = h("input", {
        class: "cm-input",
        placeholder: "What is the tiniest 2-minute step?",
        "aria-label": "Your tiniest 2-minute step",
        maxlength: "200",
      }) as HTMLInputElement;
      const row = h("div", { class: "cm-row" });
      row.append(
        h("span", {}, "What is the tiniest 2-minute step we can do right now?"),
        stepInput,
        button(
          "Start it",
          async () => {
            const step = stepInput.value.trim();
            if (!step || !serviceOk) return;
            await svc("POST", "/timers", {
              label: `2-minute step: ${step}`,
              kind: "timer",
              minutes: 2,
            });
            svcState = await svc<MateState>("POST", "/pinned", { goal: step });
            await logEvents([{ type: "stuck-step", text: step }]);
            setCue("breathing", 8000);
            stuckSlot.replaceChildren(
              h(
                "p",
                {},
                `Started: ${step}. Two minutes, then Mate checks back.`
              )
            );
            renderPanelDynamicKeep(stuckSlot);
          },
          "cm-btn cm-btn-primary"
        )
      );
      stuckSlot.append(row);
      stepInput.focus();
    });
    tools.append(h("div", { style: "height:8px" }), stuckBtn, stuckSlot);

    const coinRow = h("div", { class: "cm-row" });
    const coinA = h("input", {
      class: "cm-input",
      placeholder: "Option A",
      "aria-label": "Coin flip option A",
      maxlength: "60",
    }) as HTMLInputElement;
    const coinB = h("input", {
      class: "cm-input",
      placeholder: "Option B",
      "aria-label": "Coin flip option B",
      maxlength: "60",
    }) as HTMLInputElement;
    const coinOut = h("span", { "aria-live": "polite" }, "");
    coinRow.append(
      coinA,
      coinB,
      button("Flip a coin", async () => {
        const a = coinA.value.trim() || "Option A";
        const b = coinB.value.trim() || "Option B";
        const winner = coinFlip(a, b);
        coinOut.textContent = `Mate picks: ${winner}`;
        setCue("celebrate", 3000);
        await logEvents([
          { type: "coin-flip", text: `${a} vs ${b} -> ${winner}` },
        ]);
      }),
      coinOut
    );
    tools.append(h("div", { style: "height:8px" }), coinRow);

    const bodyRow = h("div", { class: "cm-row" });
    bodyRow.append(
      button("Body doubling · 25 min", async () => {
        if (!serviceOk) return;
        await svc("POST", "/timers", {
          label: "Body doubling session",
          kind: "timer",
          minutes: 25,
        });
        await logEvents([
          { type: "body-doubling-started", text: "25 minutes" },
        ]);
        setCue("breathing", 8000);
        await toast(
          "success",
          "Body doubling started. Mate keeps quiet company for 25 minutes."
        );
        await refreshServiceState();
        renderPanel();
      }),
      button("Stop body doubling", async () => {
        if (!serviceOk) return;
        const active = (svcState?.timers ?? []).find(
          (t) => t.status === "active" && t.label.startsWith("Body doubling")
        );
        if (active) {
          svcState = await svc<MateState>("POST", "/timers/action", {
            id: active.id,
            action: "cancel",
          });
          renderPanel();
        }
      })
    );
    tools.append(h("div", { style: "height:8px" }), bodyRow);
  }

  const mediaRow = h("div", { class: "cm-row" });
  const jokeOut = h("div", { style: "flex-basis:100%" });
  mediaRow.append(
    button("Tell me a joke", () => tellJoke(jokeOut)),
    settings.musicEnabled
      ? button(
          musicPlaying ? "Stop Plaza" : "Play Plaza lofi",
          () => toggleMusic(),
          "cm-btn"
        )
      : h("span", {})
  );
  mediaRow.querySelectorAll("button").forEach((b) => {
    if (b.textContent?.includes("Plaza"))
      b.setAttribute("data-music-toggle", "");
  });
  if (settings.musicEnabled) {
    const vol = h("input", {
      type: "range",
      min: "0",
      max: "100",
      value: String(Math.round(settings.musicVolume * 100)),
      "aria-label": "Music volume",
    }) as HTMLInputElement;
    vol.addEventListener("change", () => {
      const v = Number(vol.value) / 100;
      if (audioEl) audioEl.volume = v;
      void saveSettings({ ...settings!, musicVolume: v });
    });
    mediaRow.append(
      vol,
      button(
        "plaza.one ↗",
        () => host.openUrl(PLAZA_HOME),
        "cm-btn cm-btn-small"
      )
    );
  }
  tools.append(h("div", { style: "height:8px" }), mediaRow, jokeOut);

  const footer = h("div", { class: "cm-row", style: "margin-top:10px" });
  footer.append(
    button(
      "Exit Mate",
      async () => {
        if (!settings) return;
        if (audioEl) audioEl.pause();
        musicPlaying = false;
        await saveSettings({ ...settings, exited: true });
        await logEvents([{ type: "exited", text: "Mate exited by user" }]);
        renderPanel();
      },
      "cm-btn cm-btn-small"
    )
  );
  section.append(tools, footer);
  return section;
}

function renderPanelDynamicKeep(_slot?: HTMLElement): void {
  // Pinned goal changed under the stuck card; a full render is simplest
  // and the stuck confirmation text is re-derivable from the Day Log.
  renderPanel();
}

function restingSection(): HTMLElement {
  const section = h("section", { class: "cm-card" });
  section.append(
    h("h2", {}, "Chamber Mate is resting"),
    h(
      "p",
      { class: "cm-muted" },
      "No pops, music, or check-ins while exited. Your settings and Day Log are kept locally."
    ),
    button(
      "Bring Mate back",
      async () => {
        if (!settings) return;
        await saveSettings({ ...settings, exited: false });
        await logEvents([{ type: "returned", text: "Mate re-enabled" }]);
        await refreshServiceState();
        renderPanel();
      },
      "cm-btn cm-btn-primary"
    )
  );
  return section;
}

function timeListEditor(
  title: string,
  values: number[],
  onChange: (next: number[]) => void
): HTMLElement {
  const box = h("div", {});
  box.append(h("h3", {}, title));
  if (values.length === 0)
    box.append(h("p", { class: "cm-muted" }, "None set."));
  values.forEach((min, idx) => {
    const row = h("div", { class: "cm-row" });
    const input = h("input", {
      type: "time",
      class: "cm-input",
      value: minutesToTime(min),
    }) as HTMLInputElement;
    input.addEventListener("change", () => {
      const parsed = parseTimeToMinutes(input.value);
      if (parsed === null) return;
      const next = [...values];
      next[idx] = parsed;
      onChange(next.sort((a, b) => a - b));
    });
    row.append(
      input,
      button(
        "Remove",
        () => onChange(values.filter((_, i) => i !== idx)),
        "cm-btn cm-btn-small"
      )
    );
    box.append(row);
  });
  box.append(
    button(
      "Add time",
      () => onChange([...values, 9 * 60].sort((a, b) => a - b)),
      "cm-btn cm-btn-small"
    )
  );
  return box;
}

function remindersSection(): HTMLElement {
  const section = h("section", { class: "cm-card" });
  if (!settings) return section;
  section.append(h("h2", {}, "Reminders"));
  section.append(
    h(
      "p",
      { class: "cm-muted" },
      "Quiz choices set the starting point. Toggles here are the source of truth. Interval reminders respect your active hours; manual timers fire anytime."
    )
  );
  for (const def of CATEGORY_DEFS) {
    const label = h("label", { class: "cm-toggle" });
    const box = h("input", { type: "checkbox" }) as HTMLInputElement;
    box.checked = settings.categories[def.id] === true;
    box.addEventListener("change", () => {
      void saveSettings({
        ...settings!,
        categories: { ...settings!.categories, [def.id]: box.checked },
      }).then(() => renderPanel());
    });
    label.append(box, h("span", {}, `${def.label} — ${def.help}`));
    section.append(label);
  }

  section.append(h("h3", {}, "Intervals"));
  const intervalDefs: {
    id: keyof MateSettings["intervals"];
    label: string;
    options: number[];
  }[] = [
    { id: "focus", label: "Focus check-in", options: [25, 50, 90] },
    { id: "posture", label: "Posture and eyes", options: [30, 50, 90] },
    { id: "water", label: "Water", options: [60, 120, 180] },
    { id: "biobreak", label: "Bio break", options: [60, 120, 180] },
  ];
  for (const def of intervalDefs) {
    const row = h("div", { class: "cm-row" });
    const select = h("select", {
      class: "cm-select",
      "aria-label": def.label,
    }) as HTMLSelectElement;
    for (const mins of def.options) {
      select.append(h("option", { value: String(mins) }, `every ${mins} min`));
    }
    select.value = String(settings.intervals[def.id]);
    select.addEventListener("change", () => {
      void saveSettings({
        ...settings!,
        intervals: { ...settings!.intervals, [def.id]: Number(select.value) },
      });
    });
    row.append(h("span", {}, def.label), select);
    section.append(row);
  }

  section.append(
    timeListEditor("Meal check times", settings.mealTimesMin, (next) => {
      void saveSettings({ ...settings!, mealTimesMin: next }).then(() =>
        renderPanel()
      );
    }),
    timeListEditor(
      "Medication cue times",
      settings.medicationTimesMin,
      (next) => {
        void saveSettings({
          ...settings!,
          medicationTimesMin: next,
          categories: {
            ...settings!.categories,
            medication:
              next.length > 0
                ? settings!.categories.medication
                : settings!.categories.medication,
          },
        }).then(() => renderPanel());
      }
    )
  );

  section.append(h("h3", {}, "Manual timers"));
  const form = h("div", {});
  const kindSel = h("select", {
    class: "cm-select",
    "aria-label": "Timer kind",
  }) as HTMLSelectElement;
  kindSel.append(
    h("option", { value: "timer" }, "One-off timer"),
    h("option", { value: "event" }, "Event countdown")
  );
  const labelInput = h("input", {
    class: "cm-input",
    placeholder: "Label, e.g. Laundry in washer",
    "aria-label": "Timer label",
    maxlength: "200",
  }) as HTMLInputElement;
  const minutesInput = h("input", {
    type: "number",
    class: "cm-input",
    value: "45",
    min: "1",
    max: "1440",
    "aria-label": "Minutes",
  }) as HTMLInputElement;
  const eventInput = h("input", {
    type: "datetime-local",
    class: "cm-input",
    "aria-label": "Event time",
  }) as HTMLInputElement;
  const followBox = h("input", { type: "checkbox" }) as HTMLInputElement;
  const followLabel = h(
    "label",
    { class: "cm-toggle" },
    followBox,
    h("span", {}, "Add 15-minute follow-up (laundry switch)")
  );
  const refreshKind = () => {
    const isEvent = kindSel.value === "event";
    minutesInput.style.display = isEvent ? "none" : "";
    eventInput.style.display = isEvent ? "" : "none";
    followLabel.style.display = isEvent ? "none" : "";
  };
  kindSel.addEventListener("change", refreshKind);
  refreshKind();
  const formRow = h("div", { class: "cm-row" });
  formRow.append(
    kindSel,
    labelInput,
    minutesInput,
    eventInput,
    button(
      "Start timer",
      async () => {
        if (!serviceOk) {
          await toast(
            "error",
            "Local helper unavailable — approve the Chamber Mate service first."
          );
          return;
        }
        const label = labelInput.value.trim();
        if (!label) {
          await toast("error", "Give the timer a label first.");
          return;
        }
        if (kindSel.value === "event") {
          const at = Date.parse(eventInput.value);
          if (!Number.isFinite(at)) {
            await toast("error", "Pick the event date and time first.");
            return;
          }
          await svc("POST", "/timers", { label, kind: "event", eventAt: at });
        } else {
          await svc("POST", "/timers", {
            label,
            kind: "timer",
            minutes: Number(minutesInput.value) || 5,
            followUpMinutes: followBox.checked ? 15 : null,
          });
        }
        await refreshServiceState();
        renderPanel();
        await toast("success", "Timer started. Mate will pop when it is due.");
      },
      "cm-btn cm-btn-primary"
    )
  );
  form.append(formRow, followLabel);

  const activeTimers = (svcState?.timers ?? []).filter(
    (t) => t.status === "active"
  );
  form.append(h("h3", {}, "Active timers"));
  if (activeTimers.length === 0)
    form.append(h("p", { class: "cm-muted" }, "No active timers."));
  for (const timer of activeTimers) {
    const row = h("div", { class: "cm-list-item" });
    row.append(
      h(
        "span",
        {},
        `${timer.label} — ${new Date(timer.endsAt).toLocaleString()}`
      ),
      button(
        "Cancel",
        async () => {
          svcState = await svc<MateState>("POST", "/timers/action", {
            id: timer.id,
            action: "cancel",
          });
          renderPanel();
        },
        "cm-btn cm-btn-small"
      )
    );
    form.append(row);
  }
  if (settings.categories.timers) {
    section.append(form);
  } else {
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "Chore timers are off in the toggles above. Enable Chore timers to start appliance and laundry timers."
      )
    );
  }
  return section;
}

function rememberedSection(): HTMLElement {
  const section = h("section", { class: "cm-card" });
  if (!settings) return section;
  section.append(h("h2", {}, "Remembered"));
  section.append(
    h(
      "p",
      { class: "cm-muted" },
      "Each item resurfaces every 30 minutes until Done or Snoozed. Snoozing one item never pauses Reminder Rules."
    )
  );
  const addRow = h("div", { class: "cm-row" });
  const input = h("input", {
    class: "cm-input",
    placeholder: "Remember to…",
    "aria-label": "New remembered item",
    maxlength: "500",
  }) as HTMLInputElement;
  addRow.append(
    input,
    button(
      "Remind me",
      async () => {
        const text = input.value.trim();
        if (!text || !serviceOk) return;
        await svc("POST", "/items", { text, quick: false });
        await refreshServiceState();
        renderPanel();
      },
      "cm-btn cm-btn-primary"
    ),
    button("Check reminders now", async () => {
      if (!serviceOk) return;
      svcState = await svc<MateState>("POST", "/tick", { now: Date.now() });
      await syncBadge();
      renderPendingSlots();
      renderPanel();
      const n = svcState?.pending.length ?? 0;
      await toast(
        "info",
        n > 0 ? `${n} item(s) waiting for you.` : "Nothing due right now."
      );
    })
  );
  section.append(addRow);

  const items = (svcState?.items ?? []).filter((i) => i.status !== "deleted");
  if (items.length === 0) {
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "Nothing remembered yet. Brain Dump in Home works too."
      )
    );
  }
  for (const item of items) {
    const row = h("div", { class: "cm-list-item" });
    const main = h("div", {});
    if (editingItemId === item.id) {
      const editInput = h("input", {
        class: "cm-input",
        value: item.text,
        maxlength: "500",
      }) as HTMLInputElement;
      main.append(
        editInput,
        h("span", { class: "cm-muted" }, ` ${item.status}`)
      );
      const actions = h("div", { class: "cm-row" });
      actions.append(
        button(
          "Save",
          async () => {
            editingItemId = null;
            svcState = await svc<MateState>("POST", "/items/action", {
              id: item.id,
              action: "edit",
              text: editInput.value,
            });
            renderPanel();
          },
          "cm-btn cm-btn-primary cm-btn-small"
        ),
        button(
          "Cancel",
          () => {
            editingItemId = null;
            renderPanel();
          },
          "cm-btn cm-btn-small"
        )
      );
      row.append(main, actions);
      section.append(row);
      continue;
    }
    const dueText =
      item.status === "done"
        ? "Done — nice work."
        : item.snoozedUntil === "indefinite"
          ? "Snoozed until further notice."
          : typeof item.snoozedUntil === "number"
            ? `Snoozed until ${new Date(item.snoozedUntil).toLocaleString()}.`
            : `Next pop ${new Date(item.nextDueAt).toLocaleTimeString()}`;
    main.append(
      h("span", {}, item.text),
      h("div", { class: "cm-muted" }, dueText)
    );
    const actions = h("div", { class: "cm-snooze-row" });
    if (item.status === "pending") {
      const select = h("select", {
        class: "cm-select",
        "aria-label": "Snooze duration",
      }) as HTMLSelectElement;
      for (const opt of SNOOZE_OPTIONS) {
        select.append(h("option", { value: opt.id }, opt.label));
      }
      actions.append(
        button(
          "Done",
          async () => {
            svcState = await svc<MateState>("POST", "/items/action", {
              id: item.id,
              action: "done",
            });
            await logEvents([{ type: "done", text: item.text }]);
            setCue("celebrate", 3000);
            await syncBadge();
            renderPanel();
          },
          "cm-btn cm-btn-primary cm-btn-small"
        ),
        select,
        button(
          "Snooze",
          async () => {
            svcState = await svc<MateState>("POST", "/items/action", {
              id: item.id,
              action: "snooze",
              snoozeOption: select.value,
            });
            renderPanel();
          },
          "cm-btn cm-btn-small"
        ),
        button(
          "Edit",
          () => {
            editingItemId = item.id;
            renderPanel();
          },
          "cm-btn cm-btn-small"
        )
      );
    }
    actions.append(
      button(
        "Delete",
        async () => {
          svcState = await svc<MateState>("POST", "/items/action", {
            id: item.id,
            action: "delete",
          });
          await syncBadge();
          renderPanel();
        },
        "cm-btn cm-btn-small"
      )
    );
    row.append(main, actions);
    section.append(row);
  }
  return section;
}

function mateSystem(): string {
  const traits = persona
    ? `You are ${persona.name}, a ${persona.tone} ${persona.archetype} with a ${persona.personality} personality and ${persona.formality} formality. ${persona.narrative}`
    : "You are Chamber Mate, a friendly guide.";
  const enabledExps = (svcState?.expansions ?? []).filter((e) => e.enabled);
  const activeLines: string[] = [];
  let activeChars = 0;
  for (const e of enabledExps) {
    const line = `- ${e.name}: ${e.message}`;
    if (activeChars + line.length > 2000) break;
    activeLines.push(line);
    activeChars += line.length + 1;
  }
  if (activeLines.length < enabledExps.length) {
    activeLines.push(
      `- …and ${enabledExps.length - activeLines.length} more (see panel)`
    );
  }
  const active = activeLines.join("\n");
  return [
    traits,
    "Rules: zero guilt; celebrate small wins; no medical advice, diagnoses, or health claims; keep replies short (2-4 sentences) unless asked for detail.",
    "The panel itself handles remember/joke/coin commands. Never claim you set a reminder unless the panel confirms it.",
    "Capability Expansions: only ever as data JSON in a ```mate-expansion fence with fields id, name, trigger, cue, message, actions. Actions allowed: show-pop, tell-joke, play-music, stop-music, set-cue. The user approves before anything activates.",
    active ? `Active expansions:\n${active}` : "No active expansions.",
  ].join("\n");
}

function appendChatNode(log: HTMLElement, role: string, text: string): void {
  const node = h(
    "div",
    { class: `cm-msg ${role === "user" ? "cm-msg-user" : "cm-msg-assistant"}` },
    text
  );
  log.append(node);
  log.scrollTop = log.scrollHeight;
}

async function saveChat(): Promise<void> {
  chat = chat
    .slice(-30)
    .map((m) => ({ role: m.role, text: m.text.slice(0, 4000) }));
  await saveJson(KEYS.chat, chat);
}

function renderProposalCard(slot: HTMLElement): void {
  slot.replaceChildren();
  if (!pendingProposal) return;
  const card = h("div", { class: "cm-pop" });
  card.append(
    h("strong", {}, `Expansion proposal: ${pendingProposal.name}`),
    h(
      "pre",
      { style: "white-space:pre-wrap;font-size:12px" },
      JSON.stringify(pendingProposal, null, 2)
    ),
    h(
      "p",
      { class: "cm-muted" },
      "Nothing activates until you approve. Expanded behaviour is data-only: pop-up text, a joke, music, or an Expression Cue."
    )
  );
  const row = h("div", { class: "cm-row" });
  row.append(
    button(
      "Approve expansion",
      async () => {
        if (!pendingProposal || !serviceOk) return;
        const result = validateExpansion(pendingProposal);
        if (!result.ok) {
          await toast(
            "error",
            `Invalid expansion: ${result.reasons.join(", ")}`
          );
          return;
        }
        await svc("POST", "/expansions", { expansion: result.expansion });
        await logEvents([
          { type: "expansion-approved", text: result.expansion.name },
        ]);
        pendingProposal = null;
        await refreshServiceState();
        renderPanel();
        await toast(
          "success",
          "Expansion approved. It fires on its trigger, or use Run in Mate Chat."
        );
      },
      "cm-btn cm-btn-primary"
    ),
    button("Reject", async () => {
      await logEvents([
        { type: "expansion-rejected", text: pendingProposal?.name ?? "" },
      ]);
      pendingProposal = null;
      renderPanel();
    })
  );
  card.append(row);
  slot.append(card);
}

function chatSection(): HTMLElement {
  const section = h("section", { class: "cm-card" });
  section.append(h("h2", {}, "Mate Chat"));
  section.append(
    h(
      "p",
      { class: "cm-muted" },
      "Talk with Mate through your selected Small Model. Try: “remember to reply to Sam”, “tell me a joke”, or “flip a coin between writing and emailing”."
    )
  );
  const log = h("div", {
    class: "cm-chat-log",
    id: "cm-chat-log",
    role: "log",
    "aria-live": "polite",
    "aria-label": "Mate Chat history",
  });
  for (const msg of chat) {
    appendChatNode(log, msg.role, msg.text);
  }
  const proposalSlot = h("div", { id: "cm-proposal-slot" });
  renderProposalCard(proposalSlot);
  const form = h("div", { class: "cm-row" });
  const input = h("input", {
    class: "cm-input",
    placeholder: "Message Mate…",
    maxlength: "2000",
    "aria-label": "Message Mate",
  }) as HTMLInputElement;
  const send = button(
    "Send",
    async () => {
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      await sendChat(text, log, proposalSlot);
    },
    "cm-btn cm-btn-primary"
  );
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") send.click();
  });
  form.append(input, send);
  section.append(log, proposalSlot, form);

  const expansions = svcState?.expansions ?? [];
  if (expansions.length > 0) {
    section.append(h("h3", {}, "Capability Expansions"));
    for (const exp of expansions) {
      const row = h("div", { class: "cm-list-item" });
      const trig =
        exp.trigger.type === "interval"
          ? `every ${exp.trigger.minutes} min`
          : exp.trigger.type === "times"
            ? `at ${exp.trigger.times.join(", ")}`
            : "manual";
      const toggle = h("input", { type: "checkbox" }) as HTMLInputElement;
      toggle.checked = exp.enabled;
      toggle.addEventListener("change", () => {
        void svc("POST", "/expansions/action", {
          id: exp.id,
          action: toggle.checked ? "enable" : "disable",
        })
          .then(() => refreshServiceState())
          .then(() => renderPanel());
      });
      row.append(
        h("span", {}, `${exp.name} (${trig}) — ${exp.message}`),
        toggle,
        button(
          "Run",
          async () => {
            if (!serviceOk) return;
            svcState = await svc<MateState>("POST", "/expansions/run", {
              id: exp.id,
            });
            await executeNewExpansions();
            renderPanel();
          },
          "cm-btn cm-btn-small"
        ),
        button(
          "Delete",
          async () => {
            await svc("POST", "/expansions/action", {
              id: exp.id,
              action: "delete",
            });
            await logEvents([{ type: "expansion-deleted", text: exp.name }]);
            await refreshServiceState();
            renderPanel();
          },
          "cm-btn cm-btn-small"
        )
      );
      section.append(row);
    }
  }
  return section;
}

async function sendChat(
  text: string,
  log: HTMLElement,
  proposalSlot: HTMLElement
): Promise<void> {
  chat.push({ role: "user", text });
  appendChatNode(log, "user", text);

  const rememberText = parseRememberIntent(text);
  if (rememberText && !serviceOk) {
    const reply =
      "I could not park that yet: the local helper is unavailable, so nothing was remembered. Approve the Chamber Mate service in Settings → Extensions, then say it again.";
    chat.push({ role: "assistant", text: reply });
    appendChatNode(log, "assistant", reply);
    await saveChat();
    return;
  }
  if (rememberText && serviceOk) {
    await svc("POST", "/items", { text: rememberText, quick: false });
    await refreshServiceState();
    const reply = `Parked: “${rememberText}”. I will resurface it every 30 minutes until you mark it Done or Snooze it.`;
    chat.push({ role: "assistant", text: reply });
    appendChatNode(log, "assistant", reply);
    await saveChat();
    return;
  }

  if (/\bjoke\b/i.test(text)) {
    const picked = nextJoke(JOKES, jokeUsed);
    if (picked) {
      jokeUsed = picked.usedIds;
      await saveJson(KEYS.jokeUsed, jokeUsed);
      setCue("joke", 6000);
      await logEvents([
        {
          type: "joke-told",
          text: `${picked.joke.setup} ${picked.joke.punchline}`,
        },
      ]);
      chat.push({ role: "assistant", text: picked.joke.setup });
      appendChatNode(log, "assistant", picked.joke.setup);
      const punchline = picked.joke.punchline;
      setTimeout(() => {
        chat.push({ role: "assistant", text: punchline });
        appendChatNode(log, "assistant", punchline);
        void saveChat();
      }, 1300);
      await saveChat();
      return;
    }
  }

  const coinMatch =
    /flip a coin(?:\s+between\s+(.+?)\s+and\s+(.+?))?\s*[?.!]*$/i.exec(text);
  if (coinMatch) {
    if (coinMatch[1] && coinMatch[2]) {
      const winner = coinFlip(coinMatch[1].trim(), coinMatch[2].trim());
      const reply = `The coin says: ${winner}. No guilt either way — pick it and take the first tiny step.`;
      chat.push({ role: "assistant", text: reply });
      appendChatNode(log, "assistant", reply);
      await logEvents([{ type: "coin-flip", text: reply }]);
    } else {
      const reply =
        "Give me two options like: flip a coin between writing and emailing.";
      chat.push({ role: "assistant", text: reply });
      appendChatNode(log, "assistant", reply);
    }
    await saveChat();
    return;
  }

  setCue("thinking", 120_000);
  try {
    const transcript = chat
      .slice(-12)
      .map((m) => `${m.role === "user" ? "User" : "Mate"}: ${m.text}`)
      .join("\n")
      .slice(-16000);
    const result = await host.generate({
      system: mateSystem(),
      prompt: transcript,
      maxOutputTokens: 700,
    });
    const replyRaw = result.text?.trim() ?? "";
    if (!replyRaw) throw new Error("empty reply");
    const expansion = parseExpansionProposal(replyRaw);
    const reply =
      replyRaw.replace(/```mate-expansion[\s\S]*?```/g, "").trim() ||
      "I have a proposal ready below.";
    chat.push({ role: "assistant", text: reply });
    appendChatNode(log, "assistant", reply);
    if (expansion) {
      pendingProposal = expansion;
      renderProposalCard(proposalSlot);
    }
  } catch (error) {
    const reply = `Mate could not reach the Small Model (${error instanceof Error ? error.message : String(error)}). Check Settings → Sessions → Small Model in OpenChamber, then try again.`;
    chat.push({ role: "assistant", text: reply });
    appendChatNode(log, "assistant", reply);
  }
  setCue(idleCue(), 0);
  await saveChat();
}

function dayLogSection(): HTMLElement {
  const section = h("section", { class: "cm-card" });
  section.append(h("h2", {}, "Day Log and Recap"));
  const events = svcState?.dayLog ?? [];
  const recap = [...events].reverse().find((e) => e.type === "recap");
  if (recap) {
    section.append(h("h3", {}, "Latest Recap"));
    section.append(h("p", { style: "white-space:pre-wrap" }, recap.text));
  }
  section.append(
    button("Write my Recap now", () => writeRecap(), "cm-btn cm-btn-primary"),
    h(
      "p",
      { class: "cm-muted" },
      `Recap time: ${settings ? minutesToTime(settings.recapTimeMin) : ""} daily. Done list first, zero guilt, created by your Small Model from today's local Day Log.`
    )
  );
  section.append(h("h3", {}, "Today"));
  const today = dayKey(Date.now());
  const todays = events
    .filter((e) => dayKey(e.ts) === today)
    .slice(-25)
    .reverse();
  if (todays.length === 0) {
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "No events today yet. Check-ins, Dones, jokes, and Recap decisions will appear here."
      )
    );
  }
  for (const e of todays) {
    const time = new Date(e.ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    section.append(
      h(
        "div",
        { class: "cm-log-line" },
        `${time} · ${e.type}${e.text ? ` · ${e.text}` : ""}`
      )
    );
  }
  return section;
}

function traitSelect(field: keyof Persona, value: string): HTMLSelectElement {
  const select = h("select", {
    class: "cm-select",
    "aria-label": field,
  }) as HTMLSelectElement;
  for (const opt of PERSONA_ENUMS[field] ?? []) {
    select.append(h("option", { value: opt }, opt.replaceAll("-", " ")));
  }
  select.value = value;
  return select;
}

async function fetchAvatarSvg(style: string, seed: string): Promise<string> {
  const url = `https://api.dicebear.com/11.x/${style}/svg?seed=${encodeURIComponent(seed)}`;
  const signal =
    typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
      ? AbortSignal.timeout(8000)
      : undefined;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`DiceBear answered ${response.status}`);
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > 512_000) throw new Error("DiceBear avatar too large");
  const text = await response.text();
  if (text.length > 512_000) throw new Error("DiceBear avatar too large");
  return text;
}

async function exportAll(): Promise<void> {
  await refreshServiceState();
  if (!serviceOk) {
    await toast(
      "error",
      "Export needs the local helper for the full Day Log. Approve the Chamber Mate service in Settings → Extensions, then export again. Nothing was exported."
    );
    return;
  }
  let freshState: MateState;
  try {
    const exported = await svc<{ state: MateState }>("GET", "/export");
    freshState = exported.state;
  } catch (error) {
    await toast(
      "error",
      `Export failed while reading the full Day Log: ${error instanceof Error ? error.message : String(error)}`
    );
    return;
  }
  const payload = {
    exportedAt: new Date().toISOString(),
    version: 1,
    persona,
    avatar,
    settings,
    answers,
    chat,
    jokeUsed,
    items: freshState.items,
    pending: freshState.pending,
    timers: freshState.timers,
    expansions: freshState.expansions,
    dayLog: freshState.dayLog,
  };
  const json = JSON.stringify(payload, null, 2);
  try {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "chamber-mate-export.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    await toast("success", "Export downloaded as chamber-mate-export.json.");
    return;
  } catch {
    // Fall through to clipboard for small exports.
  }
  if (json.length <= 32000) {
    await host.writeClipboard(json);
    await toast("success", "Export copied to clipboard (JSON).");
  } else {
    await toast(
      "error",
      "Export is too large for the clipboard and download was blocked here. Reduce Day Log history, then export again."
    );
  }
}

async function eraseAll(): Promise<void> {
  if (audioEl) audioEl.pause();
  musicPlaying = false;
  if (serviceOk) {
    try {
      await svc("POST", "/erase", {});
    } catch (error) {
      await toast(
        "error",
        `Erase stopped: the local helper could not clear its Day Log (${error instanceof Error ? error.message : String(error)}). Nothing was erased by this attempt — check the helper in Settings → Extensions and try again.`
      );
      return;
    }
  }
  let storageFailures = 0;
  for (const key of Object.values(KEYS)) {
    try {
      await host.storage.delete(key);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code !== "HOST_UNAVAILABLE") storageFailures++;
    }
  }
  if (storageFailures > 0) {
    await toast(
      "error",
      `Erase incomplete: ${storageFailures} local store(s) could not be cleared. Your in-memory Mate state is kept so you can retry Erase All.`
    );
    return;
  }
  settings = null;
  persona = null;
  avatar = null;
  answers = {};
  chat = [];
  jokeUsed = [];
  svcState = null;
  pendingProposal = null;
  eraseArmed = false;
  await refreshServiceState();
  renderPanel();
  await toast(
    "success",
    "Chamber Mate erased. Everything local is gone — the quiz is ready when you are."
  );
}

function settingsSection(): HTMLElement {
  const section = h("section", { class: "cm-card" });
  if (!settings || !persona) return section;
  section.append(h("h2", {}, "Settings"));

  section.append(h("h3", {}, "Persona"));
  const nameInput = h("input", {
    class: "cm-input",
    value: persona.name,
    maxlength: "40",
  }) as HTMLInputElement;
  const selects = new Map<string, HTMLSelectElement>();
  const traitGrid = h("div", { class: "cm-row" });
  for (const field of [
    "ageBand",
    "genderPresentation",
    "archetype",
    "personality",
    "tone",
    "humour",
    "formality",
  ] as const) {
    const sel = traitSelect(field, String(persona[field]));
    selects.set(field, sel);
    traitGrid.append(
      h("label", { class: "cm-row" }, h("span", {}, `${field}: `), sel)
    );
  }
  const personaRow = h("div", { class: "cm-row" });
  personaRow.append(
    h("label", { class: "cm-row" }, h("span", {}, "Name: "), nameInput),
    button(
      "Save Persona",
      async () => {
        if (!persona) return;
        const next: Persona = {
          ...persona,
          name: nameInput.value.trim().slice(0, 40) || persona.name,
          ageBand: selects.get("ageBand")?.value ?? persona.ageBand,
          genderPresentation:
            selects.get("genderPresentation")?.value ??
            persona.genderPresentation,
          archetype: selects.get("archetype")?.value ?? persona.archetype,
          personality: selects.get("personality")?.value ?? persona.personality,
          tone: selects.get("tone")?.value ?? persona.tone,
          humour: selects.get("humour")?.value ?? persona.humour,
          formality: selects.get("formality")?.value ?? persona.formality,
        };
        persona = next;
        await saveJson(KEYS.persona, next);
        renderPanel();
        await toast("success", "Persona saved.");
      },
      "cm-btn cm-btn-primary"
    )
  );
  section.append(personaRow, traitGrid);

  const avatarRow = h("div", { class: "cm-row" });
  avatarRow.append(
    button("Regenerate avatar", async () => {
      if (!avatar) return;
      setCue("thinking", 8000);
      try {
        const seed = hashSeed(`${avatar.seed}|${Date.now()}`);
        const svg = await fetchAvatarSvg(avatar.style, seed);
        avatar = { style: avatar.style, seed, svg, license: avatar.license };
        await saveJson(KEYS.avatar, avatar);
        renderPanel();
      } catch (error) {
        await toast(
          "error",
          `DiceBear unreachable: ${error instanceof Error ? error.message : String(error)}`
        );
      }
      setCue(idleCue(), 0);
    }),
    button(
      retakeArmed
        ? "Click again to retake quiz (settings kept)"
        : "Retake quiz",
      async () => {
        if (!retakeArmed) {
          retakeArmed = true;
          renderPanel();
          return;
        }
        retakeArmed = false;
        quizMode = "retake";
        quizDraft = {};
        quizStep = -1;
        renderPanel();
      }
    )
  );
  section.append(h("h3", {}, "Avatar"), avatarRow);

  section.append(h("h3", {}, "Sensory Preferences"));
  const sensoryRow = h("div", { class: "cm-row" });
  const animSel = h("select", {
    class: "cm-select",
    "aria-label": "Animation level",
  }) as HTMLSelectElement;
  animSel.append(
    h("option", { value: "gentle" }, "Gentle animation"),
    h("option", { value: "full" }, "Full animation"),
    h("option", { value: "off" }, "Animation off")
  );
  animSel.value = settings.sensory.animation;
  animSel.addEventListener("change", () => {
    void saveSettings({
      ...settings!,
      sensory: {
        ...settings!.sensory,
        animation: animSel.value as MateSettings["sensory"]["animation"],
      },
    });
  });
  const popupSel = h("select", {
    class: "cm-select",
    "aria-label": "Popup style",
  }) as HTMLSelectElement;
  popupSel.append(
    h("option", { value: "fade" }, "Fade in softly"),
    h("option", { value: "pop" }, "Pop in gently")
  );
  popupSel.value = settings.sensory.popupIntensity;
  popupSel.addEventListener("change", () => {
    void saveSettings({
      ...settings!,
      sensory: {
        ...settings!.sensory,
        popupIntensity:
          popupSel.value as MateSettings["sensory"]["popupIntensity"],
      },
    });
  });
  sensoryRow.append(
    h("span", {}, "Animation"),
    animSel,
    h("span", {}, "Popups"),
    popupSel
  );
  const voiceRow = h("label", { class: "cm-toggle" });
  const voiceBox = h("input", {
    type: "checkbox",
    disabled: true,
  }) as HTMLInputElement;
  voiceBox.checked = settings.voiceRequested;
  voiceRow.append(
    voiceBox,
    h(
      "span",
      {},
      "Voice check-ins — waiting on an OpenChamber speak API. Text pops always work."
    )
  );
  section.append(sensoryRow, voiceRow);

  section.append(h("h3", {}, "Your data"));
  section.append(
    h(
      "p",
      { class: "cm-muted" },
      "Everything stays on this machine and your OpenChamber server. Export is one JSON file including the avatar SVG. Erase All clears local storage and service files, then returns to the quiz."
    )
  );
  const dataRow = h("div", { class: "cm-row" });
  dataRow.append(
    button("Export my data (JSON)", () => exportAll(), "cm-btn cm-btn-primary"),
    button(
      eraseArmed ? "Click again to ERASE EVERYTHING" : "Erase All",
      async () => {
        if (!eraseArmed) {
          eraseArmed = true;
          renderPanel();
          setTimeout(() => {
            eraseArmed = false;
          }, 8000);
          return;
        }
        await eraseAll();
      },
      "cm-btn cm-btn-danger"
    )
  );
  section.append(dataRow);
  return section;
}

function linkButton(label: string, url: string): HTMLButtonElement {
  return button(label, () => host.openUrl(url), "cm-btn cm-btn-small");
}

function aboutSection(withExitNote: boolean): HTMLElement {
  const section = h("section", { class: "cm-card" });
  section.append(h("h2", {}, "About Chamber Mate"));
  section.append(
    h(
      "p",
      { class: "cm-muted" },
      "A friendly human guide for people who identify with autism and ADHD. Zero guilt is a design invariant: no dying pet, no streak shame."
    ),
    h("h3", {}, "Platform limits"),
    h(
      "p",
      { class: "cm-muted" },
      "OpenChamber has no always-on overlay surface and no extension voice API yet, so Mate lives in this panel and the Work Status section with popover pops. Scheduled pops reach open frames; Pending items persist and surface grouped on next open. Upstream requests are tracked in this repo:"
    )
  );
  const links = h("div", { class: "cm-row" });
  links.append(
    linkButton("Overlay surface tracking issue", UPSTREAM_OVERLAY_URL),
    linkButton("Voice API tracking issue", UPSTREAM_VOICE_URL)
  );
  section.append(links);
  section.append(
    h("h3", {}, "Attribution"),
    h(
      "p",
      { class: "cm-muted" },
      "Jokes: CleanComedy dataset (gorovuha/CleanComedy), CC BY 4.0 — filtered deterministic subset shipped in the package. Avatar: DiceBear — lorelei, notionists, and open-peeps styles are CC0 1.0; adventurer style by Lisa Wischofsky (Figma), CC BY 4.0, attribution here and in NOTICE. Music: Nightwave Plaza stream, credit at plaza.one; stream is played at runtime, not redistributed."
    )
  );
  const creditLinks = h("div", { class: "cm-row" });
  creditLinks.append(
    linkButton(
      "CleanComedy (CC BY 4.0)",
      "https://github.com/gorovuha/CleanComedy"
    ),
    linkButton("DiceBear licenses", "https://www.dicebear.com/licenses/"),
    linkButton("Nightwave Plaza", PLAZA_HOME)
  );
  section.append(creditLinks);
  if (withExitNote) {
    section.append(
      h(
        "p",
        { class: "cm-muted" },
        "Exit Mate lives in Home: it hides Mate and pauses pops and music while keeping your data."
      )
    );
  }
  return section;
}

const PERSONA_SYSTEM = [
  "You configure Chamber Mate, a friendly human guide for a person who identifies with autism and ADHD.",
  "Return ONLY one JSON object with keys: name, ageBand, genderPresentation, archetype, personality, tone, humour, formality, narrative.",
  "The seven trait fields MUST equal the quiz answers exactly. Name is 1-40 characters and fits the archetype. Narrative is one sentence, max 60 words, warm and concrete, with no medical claims.",
].join(" ");

let quizStep = -1;
let quizDraft: QuizAnswers = {};
let quizMode: "setup" | "retake" = "setup";
let quizFinishing = false;

function advanceQuiz(): void {
  quizStep++;
  if (quizStep >= QUIZ_QUESTIONS.length) {
    void finishQuiz();
  } else {
    renderPanel();
  }
}

async function generatePersonaDraft(
  draft: QuizAnswers
): Promise<{ persona: Persona; note: string }> {
  try {
    const first = await host.generate({
      system: PERSONA_SYSTEM,
      prompt: JSON.stringify(draft),
      maxOutputTokens: 600,
    });
    let result = validatePersonaDraft(first.text ?? "", draft);
    if (!result.ok) {
      const retry = await host.generate({
        system: PERSONA_SYSTEM,
        prompt: `Previous JSON was invalid (${result.reason}). Return ONLY corrected JSON.\nAnswers: ${JSON.stringify(draft)}\nPrevious: ${(first.text ?? "").slice(0, 1500)}`,
        maxOutputTokens: 600,
      });
      result = validatePersonaDraft(retry.text ?? "", draft);
    }
    if (result.ok) return { persona: result.persona, note: "" };
  } catch {
    // Fall through to the deterministic template.
  }
  return {
    persona: fallbackPersona(draft),
    note: "Small Model draft unavailable — a template Persona was used. Every trait stays editable in Settings.",
  };
}

async function commitQuiz(nextPersona: Persona): Promise<void> {
  persona = nextPersona;
  answers = quizDraft;
  const fresh = defaultsFromAnswers(quizDraft);
  if (quizMode === "setup") {
    settings = fresh;
  } else if (settings) {
    // Retake replaces Persona suggestions and sensory answers;
    // reminder settings (categories, intervals, times) are kept.
    settings = {
      ...settings,
      exited: false,
      sensory: fresh.sensory,
      voiceRequested: fresh.voiceRequested,
      musicEnabled: fresh.musicEnabled,
    };
  }
  await saveJson(KEYS.answers, answers);
  await saveJson(KEYS.persona, persona);
  if (avatar) await saveJson(KEYS.avatar, avatar);
  if (settings) await saveSettings(settings);
  await logEvents([
    {
      type: quizMode === "setup" ? "quiz-completed" : "quiz-retaken",
      text: persona.name,
    },
  ]);
  quizMode = "setup";
  quizStep = -1;
  quizDraft = {};
  setCue("celebrate", 6000);
  renderPanel();
  await toast("success", `${persona.name} is ready. Mate is in Home.`);
}

async function finishQuiz(): Promise<void> {
  if (quizFinishing) return;
  quizFinishing = true;
  const root = appRoot();
  root.replaceChildren(
    h(
      "section",
      { class: "cm-card" },
      h("p", {}, "Mate is thinking about your answers…")
    )
  );
  setCue("thinking", 120_000);
  const { persona: draftPersona, note } = await generatePersonaDraft(quizDraft);
  setCue(idleCue(), 0);
  const seed = hashSeed(`${draftPersona.name}|${JSON.stringify(quizDraft)}`);
  const card = h("section", { class: "cm-card" });
  card.append(
    h("h2", {}, `Meet ${draftPersona.name}`),
    h("p", {}, draftPersona.narrative)
  );
  if (note) card.append(h("p", { class: "cm-muted" }, note));
  card.append(h("h3", {}, "Pick an avatar style"));
  const row = h("div", { class: "cm-row" });
  const previewSlot = h("div", { class: "cm-row" });
  const pickStatus = h(
    "p",
    { class: "cm-muted" },
    "Pick a style, then fetch that one avatar."
  );
  let selectedStyle: (typeof AVATAR_STYLES)[number] | null = null;
  let selectedSvg = "";
  const useBtn = button(
    "Use this avatar",
    async () => {
      if (!selectedStyle) return;
      avatar = {
        style: selectedStyle.id,
        seed,
        svg: selectedSvg,
        license: selectedStyle.license,
      };
      quizFinishing = false;
      await commitQuiz(draftPersona);
    },
    "cm-btn cm-btn-primary"
  );
  useBtn.disabled = true;
  for (const style of AVATAR_STYLES) {
    const btn = h("button", { class: "cm-avatar-card", type: "button" });
    btn.append(
      h("div", { class: "cm-avatar-initial" }, draftPersona.name.slice(0, 1)),
      h("div", {}, style.label),
      h("div", { class: "cm-muted" }, style.license)
    );
    btn.addEventListener("click", async () => {
      selectedStyle = style;
      document
        .querySelectorAll(".cm-avatar-card-selected")
        .forEach((el) => el.classList.remove("cm-avatar-card-selected"));
      btn.classList.add("cm-avatar-card-selected");
      pickStatus.textContent = `Fetching ${style.label}…`;
      previewSlot.replaceChildren();
      try {
        selectedSvg = await fetchAvatarSvg(style.id, seed);
        const holder = h("div", { class: "cm-avatar-wrap" });
        const circle = h("div", { class: "cm-avatar-circle" });
        circle.innerHTML = sanitizeSvg(selectedSvg);
        holder.append(circle);
        previewSlot.append(holder);
        pickStatus.textContent =
          "This is your avatar. Use it, or pick another style.";
      } catch {
        selectedSvg = "";
        pickStatus.textContent =
          "DiceBear unreachable right now — you can still continue with a placeholder tile, or go Back and try again.";
      }
      useBtn.disabled = false;
    });
    row.append(btn);
  }
  card.append(row, previewSlot, pickStatus, useBtn);
  card.append(
    h(
      "p",
      { class: "cm-muted" },
      "Generated once with the DiceBear HTTP API from a stable seed, then cached locally. License per style is recorded in NOTICE and your export."
    ),
    button("Back to quiz", () => {
      quizFinishing = false;
      quizStep = QUIZ_QUESTIONS.length - 1;
      renderPanel();
    })
  );
  root.replaceChildren(card);
}

function quizSection(): HTMLElement {
  const section = h("section", { class: "cm-card" });
  if (quizStep < 0) {
    section.append(
      h("h2", {}, "Welcome to Chamber Mate"),
      h(
        "p",
        {},
        "A friendly human guide for your workday: water and food nudges, time anchors, remembered intentions, and a zero-guilt Recap. Everything stays local, and every category is opt-in."
      ),
      h(
        "p",
        { class: "cm-muted" },
        "25 short questions. About two minutes. You can edit every trait and toggle later."
      ),
      button(
        "Start the quiz",
        () => {
          quizStep = 0;
          renderPanel();
        },
        "cm-btn cm-btn-primary"
      )
    );
    return section;
  }
  const question: QuizQuestion | undefined = QUIZ_QUESTIONS[quizStep];
  if (!question) {
    section.append(h("p", {}, "Mate is thinking about your answers…"));
    return section;
  }
  const progress = h("div", {
    class: "cm-progress",
    role: "progressbar",
    "aria-valuemin": "0",
    "aria-valuemax": String(QUIZ_QUESTIONS.length),
    "aria-valuenow": String(Math.min(quizStep + 1, QUIZ_QUESTIONS.length)),
    "aria-label": "Quiz progress",
  });
  progress.append(
    h("div", {
      class: "cm-progress-bar",
      style: `width:${Math.round(((quizStep + 1) / (QUIZ_QUESTIONS.length + 1)) * 100)}%`,
    })
  );
  section.append(
    progress,
    h(
      "p",
      { class: "cm-muted" },
      `Question ${quizStep + 1} of ${QUIZ_QUESTIONS.length} · ${question.group}`
    ),
    h("h2", {}, question.title),
    h("p", { class: "cm-muted" }, question.help)
  );
  if (question.kind === "single") {
    for (const opt of question.options) {
      const selected = quizDraft[question.id] === opt.value;
      const btn = button(
        opt.label,
        () => {
          quizDraft[question.id] = opt.value;
          advanceQuiz();
        },
        `cm-choice${selected ? " cm-choice-selected" : ""}`
      );
      section.append(btn);
    }
  } else {
    const current = new Set(
      Array.isArray(quizDraft[question.id])
        ? (quizDraft[question.id] as string[])
        : []
    );
    const chips = h("div", { class: "cm-chips" });
    for (const opt of question.options) {
      const chip = button(
        opt.label,
        () => {
          if (question.id === "medicationTimes") {
            if (opt.value === "none") {
              current.clear();
              current.add("none");
            } else {
              current.delete("none");
              if (current.has(opt.value)) current.delete(opt.value);
              else current.add(opt.value);
            }
          } else if (current.has(opt.value)) {
            current.delete(opt.value);
          } else {
            current.add(opt.value);
          }
          quizDraft[question.id] = [...current];
          renderPanel();
        },
        `cm-chip${current.has(opt.value) ? " cm-chip-selected" : ""}`
      );
      chips.append(chip);
    }
    section.append(
      chips,
      button(
        "Next",
        () => {
          advanceQuiz();
        },
        "cm-btn cm-btn-primary"
      )
    );
  }
  const nav = h("div", { class: "cm-row", style: "margin-top:10px" });
  if (quizStep > 0) {
    nav.append(
      button("Back", () => {
        quizStep--;
        renderPanel();
      })
    );
  }
  if (question.id === "medicationTimes") {
    nav.append(
      button("Skip medication cues", () => {
        quizDraft[question.id] = ["none"];
        advanceQuiz();
      })
    );
  }
  section.append(nav);
  return section;
}

function renderPanel(): void {
  const root = appRoot();
  root.replaceChildren();
  if (!serviceOk && settings) {
    root.append(
      h(
        "div",
        { class: "cm-banner" },
        "Local helper not reachable. Approve the Chamber Mate local service in Settings → Extensions. Quiz, avatar, and chat still work; reminders and Day Log need the helper."
      )
    );
  }
  if (!settings || !persona) {
    root.append(quizSection());
    return;
  }
  if (settings.exited) {
    root.append(restingSection(), aboutSection(false));
    return;
  }
  root.append(
    homeSection(),
    remindersSection(),
    rememberedSection(),
    chatSection(),
    dayLogSection(),
    settingsSection(),
    aboutSection(true)
  );
  renderPendingSlots();
  if ((svcState?.pending.length ?? 0) > 0) schedulePopCollapse();
}

function renderPanelDynamic(): void {
  if (surface === "panel") renderPanel();
}

async function openMatePopover(anchor: HTMLElement): Promise<void> {
  const rect = anchor.getBoundingClientRect();
  try {
    await host.openPopover({
      id: `mate-pop-${Date.now()}`,
      anchor: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      width: 340,
      height: 320,
      data: {},
    });
  } catch {
    await toast(
      "info",
      "Reminder pop-out needs a newer OpenChamber with popover support. Pending items are listed in the panel."
    );
  }
}

function renderStatus(): void {
  const root = appRoot();
  root.replaceChildren();
  if (settings && persona && settings.exited) {
    const card = h("div", { class: "cm-status-card" });
    card.append(
      h(
        "div",
        {},
        h("strong", {}, "Chamber Mate"),
        h(
          "div",
          { class: "cm-muted" },
          "Resting — open the panel to bring Mate back."
        )
      ),
      button("Open Mate", () => host.openSurface("plugin:chamber-mate"))
    );
    root.append(card);
    void host.setHeight(90).catch(() => undefined);
    return;
  }
  if (!settings || !persona) {
    const card = h("div", { class: "cm-status-card" });
    card.append(
      avatarWrap(true),
      h(
        "div",
        {},
        h("strong", {}, "Chamber Mate"),
        h(
          "div",
          { class: "cm-muted" },
          settings?.exited
            ? "Resting — open the panel to bring Mate back."
            : "Take the quiz to meet your guide."
        )
      )
    );
    root.append(card);
    void host.setHeight(120).catch(() => undefined);
    return;
  }
  const card = h("div", { class: "cm-status-card" });
  const wrap = avatarWrap(true);
  const pendingCount = svcState?.pending.length ?? 0;
  const col = h("div", {});
  col.append(
    h("strong", {}, persona.name),
    h("div", { class: "cm-muted" }, cueStatusText(currentCue)),
    h("div", { "data-pending-slot": "", "aria-live": "polite" })
  );
  const actions = h("div", { class: "cm-row" });
  actions.append(
    button("Open Mate", () => host.openSurface("plugin:chamber-mate")),
    pendingCount > 0
      ? button("View waiting", () => openMatePopover(wrap))
      : h("span", {})
  );
  card.append(wrap, col);
  root.append(card, actions);
  renderPendingSlots();
  void host.setHeight(pendingCount > 0 ? 240 : 150).catch(() => undefined);
}

function renderPopover(): void {
  const root = appRoot();
  root.replaceChildren();
  const card = h("div", { class: "cm-status-pop" });
  const head = h("div", { class: "cm-row" });
  head.append(
    avatarWrap(true),
    h("strong", {}, persona?.name ?? "Chamber Mate"),
    button("Close", () => host.close(), "cm-btn cm-btn-small")
  );
  card.append(
    head,
    h("div", { "data-pending-slot": "", "aria-live": "polite" })
  );
  root.append(card);
  renderPendingSlots();
  void host.setHeight(320).catch(() => undefined);
}

async function boot(): Promise<void> {
  const rawSettings = await loadJson<unknown>(KEYS.settings);
  const validatedSettings = rawSettings ? validateSettings(rawSettings) : null;
  settings = validatedSettings?.ok ? validatedSettings.settings : null;
  persona = (await loadJson<Persona>(KEYS.persona)) ?? null;
  avatar = (await loadJson<AvatarState>(KEYS.avatar)) ?? null;
  if (avatar && !avatar.license) {
    avatar.license =
      AVATAR_STYLES.find((s) => s.id === avatar!.style)?.license ??
      "DiceBear style terms apply";
  }
  answers = (await loadJson<QuizAnswers>(KEYS.answers)) ?? {};
  chat = (await loadJson<{ role: string; text: string }[]>(KEYS.chat)) ?? [];
  jokeUsed = (await loadJson<string[]>(KEYS.jokeUsed)) ?? [];
  if (settings) {
    document.body.dataset.anim = settings.sensory.animation;
    document.body.dataset.popup = settings.sensory.popupIntensity;
  }
  await refreshServiceState();
  await executeNewExpansions();
  if (surface === "status") renderStatus();
  else if (surface === "popover") renderPopover();
  else renderPanel();
  if ((svcState?.pending.length ?? 0) > 0) {
    popExpanded = true;
    schedulePopCollapse();
    if (surface === "panel") renderPanel();
  }
}

host.onReady((ctx) => {
  readySeen = true;
  surface = ctx.surface;
  document.body.dataset.theme = ctx.theme.mode;
  try {
    applyHostReady(ctx, document.documentElement);
  } catch {
    // The UI kit is optional; our CSS carries the prototype.
  }
  if (!booted) {
    booted = true;
    void boot();
  }
});

// Outside a host iframe no ready snapshot ever arrives. Boot after a
// short grace period so the panel still renders standalone; host
// calls then fail soft through the existing catches.
let readySeen = false;
setTimeout(() => {
  if (!readySeen && !booted) {
    booted = true;
    surface = "panel";
    void boot();
  }
}, 1500);

host.onServiceEvent((event) => {
  if (event.topic !== "mate:pending") return;
  void refreshServiceState().then(async () => {
    await executeNewExpansions();
    popExpanded = true;
    schedulePopCollapse();
    const active = document.activeElement;
    const typing =
      active instanceof HTMLElement &&
      (active.tagName === "INPUT" ||
        active.tagName === "TEXTAREA" ||
        active.tagName === "SELECT" ||
        active.isContentEditable);
    if (surface === "panel") {
      if (typing) {
        // Preserve in-progress input; pending pops still update and
        // the user can refresh by acting. Full lists catch up on
        // the next interaction-driven render.
        renderPendingSlots();
      } else {
        renderPanel();
      }
    } else if (surface === "status") renderStatus();
    else if (surface === "popover") renderPopover();
    renderPendingSlots();
  });
});
