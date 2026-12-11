import type { CategoryId, CueName } from "./types.ts";

export interface QuizOption {
  value: string;
  label: string;
}

export interface QuizQuestion {
  id: string;
  group: "persona" | "routine" | "categories" | "sensory";
  title: string;
  help: string;
  kind: "single" | "multi";
  options: QuizOption[];
}

function timeOptions(fromHour: number, toHour: number): QuizOption[] {
  const out: QuizOption[] = [];
  for (let h = fromHour; h <= toHour; h++) {
    const hh = String(h).padStart(2, "0");
    out.push({ value: `${hh}:00`, label: `${hh}:00` });
  }
  return out;
}

export const PERSONA_ENUMS: Record<string, string[]> = {
  ageBand: ["young-adult", "adult", "older-adult"],
  genderPresentation: ["feminine", "masculine", "neutral", "androgynous"],
  archetype: ["guide", "coach", "buddy", "caregiver"],
  personality: ["warm", "playful", "calm", "direct"],
  tone: ["gentle", "balanced", "direct"],
  humour: ["often", "sometimes", "rarely"],
  formality: ["casual", "friendly", "formal"],
};

export const NAME_SUGGESTIONS: Record<string, string[]> = {
  guide: ["Rowan", "Wren", "Juniper", "Ash"],
  coach: ["Sam", "Riley", "Quinn", "Devon"],
  buddy: ["Pip", "Milo", "Nix", "Tomato"],
  caregiver: ["Fern", "Iris", "Basil", "Opal"],
};

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: "ageBand",
    group: "persona",
    title: "How old should your guide seem?",
    help: "This is the Mate persona you will spend the workday with.",
    kind: "single",
    options: [
      { value: "young-adult", label: "Young adult (18–29)" },
      { value: "adult", label: "Adult (30–49)" },
      { value: "older-adult", label: "Older adult (50+)" },
    ],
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
      { value: "androgynous", label: "Androgynous" },
    ],
  },
  {
    id: "archetype",
    group: "persona",
    title: "Pick a guide role",
    help: "Profession-like flavour for how the Mate helps.",
    kind: "single",
    options: [
      { value: "guide", label: "Guide — steady directions" },
      { value: "coach", label: "Coach — momentum and next steps" },
      { value: "buddy", label: "Buddy — side-by-side company" },
      { value: "caregiver", label: "Care companion — gentle check-ins" },
    ],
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
      { value: "direct", label: "Direct" },
    ],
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
      { value: "direct", label: "Direct" },
    ],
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
      { value: "rarely", label: "Rarely" },
    ],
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
      { value: "formal", label: "Formal" },
    ],
  },
  {
    id: "dayStart",
    group: "routine",
    title: "When does your workday usually start?",
    help: "Interval reminders only fire inside your active hours.",
    kind: "single",
    options: timeOptions(5, 11),
  },
  {
    id: "dayEnd",
    group: "routine",
    title: "When does it usually end?",
    help: "Wind-down and the Recap anchor to this window.",
    kind: "single",
    options: timeOptions(16, 23),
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
      { value: "flexible", label: "My day flexes a lot" },
    ],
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
      { value: "snacks", label: "Afternoon snack" },
    ],
  },
  {
    id: "windDown",
    group: "routine",
    title: "When is wind-down, and your daily Recap?",
    help: "The sleepy cue starts here. Recap pop waits for you.",
    kind: "single",
    options: timeOptions(19, 23),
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
      { value: "none", label: "Skip — no medication cues" },
    ],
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
      { value: "hygiene", label: "Morning/evening hygiene anchors" },
    ],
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
      { value: "eyes", label: "Eye strain resets" },
    ],
  },
  {
    id: "transitions",
    group: "categories",
    title: "Time and transitions",
    help: "A visible clock for time blindness, without panic alarms.",
    kind: "multi",
    options: [
      { value: "focus", label: "Focus time-block check-ins" },
      { value: "countdowns", label: "Manual event countdowns (T-15/T-5)" },
    ],
  },
  {
    id: "chores",
    group: "categories",
    title: "Chores and out-of-sight timers",
    help: "Laundry, microwave, hot drinks — things easy to forget.",
    kind: "multi",
    options: [{ value: "timers", label: "One-off appliance and chore timers" }],
  },
  {
    id: "messagesMeds",
    group: "categories",
    title: "Messages and daily cues",
    help: "End-of-day unanswered-message prompt and medication cues.",
    kind: "multi",
    options: [
      { value: "messages", label: "Unanswered messages prompt" },
      { value: "medication", label: "Medication cue times" },
    ],
  },
  {
    id: "resetTools",
    group: "categories",
    title: "Unstuck and reset tools",
    help: "For task paralysis, tension, and decision knots.",
    kind: "multi",
    options: [
      { value: "stuck", label: "Stuck button and 2-minute micro-step" },
      { value: "reset", label: "Breathing and sensory reset prompts" },
    ],
  },
  {
    id: "capture",
    group: "categories",
    title: "Capture without derailing",
    help: "Random thoughts get parked, not chased.",
    kind: "multi",
    options: [
      { value: "braindump", label: "Brain Dump quick capture" },
      { value: "pinnedgoal", label: "Pinned goal bubble" },
    ],
  },
  {
    id: "dayend",
    group: "categories",
    title: "End-of-day bundle",
    help: "Desk sweep and wrap-up inside the Recap pop.",
    kind: "multi",
    options: [{ value: "dayend", label: "Desk sweep and wrap-up prompt" }],
  },
  {
    id: "animation",
    group: "sensory",
    title: "Animation level",
    help: "Expression Cues can be lively, gentle, or still icons.",
    kind: "single",
    options: [
      { value: "full", label: "Full — bounces included" },
      { value: "gentle", label: "Gentle — fades and small moves" },
      { value: "off", label: "Off — static icons only" },
    ],
  },
  {
    id: "voice",
    group: "sensory",
    title: "Voice check-ins",
    help: "OpenChamber exposes no extension voice API yet, so this reserves the toggle. Text pops always work.",
    kind: "single",
    options: [
      { value: "off", label: "Text only for now" },
      { value: "on", label: "Yes, when the host API exists" },
    ],
  },
  {
    id: "music",
    group: "sensory",
    title: "Lofi music with Mate?",
    help: "Nightwave Plaza stream, manual play only, never autoplay.",
    kind: "single",
    options: [
      { value: "manual", label: "Yes, manual play/stop" },
      { value: "off", label: "No music" },
    ],
  },
  {
    id: "popup",
    group: "sensory",
    title: "Reminder pop style",
    help: "Fade in softly, or pop in with a small bounce.",
    kind: "single",
    options: [
      { value: "fade", label: "Fade in softly" },
      { value: "pop", label: "Pop in gently" },
    ],
  },
];

export interface RuleDef {
  id: string;
  category: CategoryId;
  kind: "interval";
  intervalMin: number;
  offsetMin: number;
  cue: CueName;
  label: string;
  popText: string;
}

export const RULES: RuleDef[] = [
  {
    id: "focus",
    category: "transitions",
    kind: "interval",
    intervalMin: 50,
    offsetMin: 0,
    cue: "reminder",
    label: "Focus check-in",
    popText:
      "Quick focus check: are you still on the task you meant, or in a rabbit hole? No judgement either way.",
  },
  {
    id: "posture",
    category: "posture",
    kind: "interval",
    intervalMin: 50,
    offsetMin: 10,
    cue: "stretch",
    label: "Posture and eyes",
    popText:
      "Drop your shoulders, unclench your jaw, and look far away for 20 seconds.",
  },
  {
    id: "water",
    category: "water",
    kind: "interval",
    intervalMin: 120,
    offsetMin: 0,
    cue: "water",
    label: "Water",
    popText: "Time for water. Have a few sips with me.",
  },
  {
    id: "biobreak",
    category: "biobreak",
    kind: "interval",
    intervalMin: 120,
    offsetMin: 30,
    cue: "reminder",
    label: "Bio break",
    popText:
      "Bio break: bathroom, refill your water, stretch — two minutes away from the screen.",
  },
];

export const SNOOZE_OPTIONS: {
  id: string;
  label: string;
  ms: number | null;
}[] = [
  { id: "10m", label: "10 minutes", ms: 10 * 60_000 },
  { id: "30m", label: "30 minutes", ms: 30 * 60_000 },
  { id: "1h", label: "1 hour", ms: 3600_000 },
  { id: "3h", label: "3 hours", ms: 3 * 3600_000 },
  { id: "6h", label: "6 hours", ms: 6 * 3600_000 },
  { id: "8h", label: "8 hours", ms: 8 * 3600_000 },
  { id: "indefinite", label: "Until further notice", ms: null },
];

export const AVATAR_STYLES: { id: string; label: string; license: string }[] = [
  {
    id: "lorelei",
    label: "Lorelei — warm illustrated guide",
    license: "CC0 1.0 — DiceBear lorelei style, no attribution required",
  },
  {
    id: "notionists",
    label: "Notionists — calm minimal figure",
    license: "CC0 1.0 — DiceBear notionists style, no attribution required",
  },
  {
    id: "open-peeps",
    label: "Open Peeps — friendly flat figure",
    license: "CC0 1.0 — DiceBear open-peeps style, no attribution required",
  },
  {
    id: "adventurer",
    label: "Adventurer — playful guide",
    license:
      "CC BY 4.0 — adventurer style by Lisa Wischofsky (Figma), attribution in NOTICE",
  },
];

export const EXPANSION_ACTIONS: string[] = [
  "show-pop",
  "tell-joke",
  "play-music",
  "stop-music",
  "set-cue",
];

export const CUE_NAMES: CueName[] = [
  "idle",
  "thinking",
  "joke",
  "sleepy",
  "reminder",
  "celebrate",
  "breathing",
  "water",
  "food",
  "stretch",
];
