export type AnimationLevel = "full" | "gentle" | "off";
export type PopupIntensity = "fade" | "pop";

export type CategoryId =
  | "water"
  | "food"
  | "hygiene"
  | "biobreak"
  | "posture"
  | "transitions"
  | "timers"
  | "messages"
  | "medication"
  | "stuckTools"
  | "capture"
  | "dayend";

export interface MateSettings {
  version: 1;
  exited: boolean;
  activeStartMin: number;
  activeEndMin: number;
  recapTimeMin: number;
  categories: Record<CategoryId, boolean>;
  intervals: {
    focus: number;
    posture: number;
    water: number;
    biobreak: number;
  };
  mealTimesMin: number[];
  medicationTimesMin: number[];
  sensory: { animation: AnimationLevel; popupIntensity: PopupIntensity };
  voiceRequested: boolean;
  musicEnabled: boolean;
  musicVolume: number;
}

export interface Persona {
  name: string;
  ageBand: string;
  genderPresentation: string;
  archetype: string;
  personality: string;
  tone: string;
  humour: string;
  formality: string;
  narrative: string;
}

export type CueName =
  | "idle"
  | "thinking"
  | "joke"
  | "sleepy"
  | "reminder"
  | "celebrate"
  | "breathing"
  | "water"
  | "food"
  | "stretch";

export interface RememberedItem {
  id: string;
  text: string;
  createdAt: number;
  intervalMin: number;
  nextDueAt: number;
  snoozedUntil: number | "indefinite" | null;
  status: "pending" | "done" | "deleted";
  quick: boolean;
}

export interface PendingEntry {
  id: string;
  kind: "rule" | "item" | "timer" | "event" | "anchor" | "recap" | "expansion";
  refId: string;
  text: string;
  cue: CueName;
  firedAt: number;
  actions?: string[];
}

export interface TimerEntry {
  id: string;
  label: string;
  kind: "timer" | "followup" | "event";
  createdAt: number;
  endsAt: number;
  status: "active" | "fired" | "done" | "cancelled";
  followUpMinutes?: number | null;
  fired15?: boolean;
  fired5?: boolean;
  snoozed15Until?: number | "indefinite" | null;
  snoozed5Until?: number | "indefinite" | null;
}

export type ExpansionTrigger =
  | { type: "interval"; minutes: number }
  | { type: "times"; times: string[] }
  | { type: "manual" };

export interface Expansion {
  id: string;
  name: string;
  trigger: ExpansionTrigger;
  cue: CueName;
  message: string;
  actions: string[];
  enabled: boolean;
}

export interface DayLogEvent {
  id: string;
  ts: number;
  type: string;
  text: string;
}

export interface MateState {
  version: 1;
  items: RememberedItem[];
  pending: PendingEntry[];
  timers: TimerEntry[];
  expansions: Expansion[];
  dayLog: DayLogEvent[];
  nextDue: Record<string, number>;
  lastRecapDate: string | null;
  anchorFired: Record<string, boolean>;
  pinnedGoal: string | null;
  recapSnoozedUntil?: number | "indefinite" | null;
  anchorSnoozedUntil?: Record<string, number | "indefinite">;
}

export type QuizAnswers = Record<string, string | string[] | undefined>;

export interface Joke {
  setup: string;
  punchline: string;
}
