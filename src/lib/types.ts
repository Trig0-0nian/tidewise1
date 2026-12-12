export const KINDS = ["read", "write", "solve", "memorize", "prepare", "other"] as const;
export type Kind = (typeof KINDS)[number];

export const DEPTHS = ["shallow", "steady", "deep"] as const;
export type Depth = (typeof DEPTHS)[number];

export const TAGS = [
  { id: "slept-badly", label: "Slept badly" },
  { id: "slept-well", label: "Slept well" },
  { id: "unwell", label: "Unwell or in pain" },
  { id: "anxious", label: "Anxious" },
  { id: "low-mood", label: "Low mood" },
  { id: "overloaded", label: "Overloaded" },
  { id: "noisy", label: "Noisy space" },
  { id: "skipped-meals", label: "Skipped meals" },
  { id: "sharp", label: "Feeling sharp" },
] as const;

export type TagId = (typeof TAGS)[number]["id"];

export interface Task {
  id: number;
  title: string;
  course: string;
  kind: Kind;
  dueDate: string;
  totalMinutes: number;
  doneMinutes: number;
  status: "open" | "done";
  isSample: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface Checkin {
  id: number;
  day: string;
  level: number;
  tags: string[];
  isSample: boolean;
  createdAt: string;
}

export interface SessionLog {
  id: number;
  taskId: number | null;
  day: string;
  depth: Depth;
  plannedMinutes: number;
  actualMinutes: number;
  levelAtStart: number;
  shrinks: number;
  isSample: boolean;
  createdAt: string;
}

export interface Prefs {
  theme: "night" | "paper" | "contrast";
  font: "default" | "atkinson" | "lexend";
  textScale: number;
  motion: "auto" | "calm" | "full";
  sound: boolean;
  haptics: boolean;
  hideClock: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  theme: "night",
  font: "default",
  textScale: 100,
  motion: "auto",
  sound: false,
  haptics: true,
  hideClock: false,
};

export interface Block {
  id: string;
  taskId: number;
  minutes: number;
  depth: Depth;
  part: number;
  parts: number;
  stretch: boolean;
}

export interface Plan {
  level: number;
  budget: number;
  doneToday: number;
  left: number;
  rest: boolean;
  breakMin: number;
  blocks: Block[];
  stretch: Block[];
  touch: Block | null;
  deferred: { taskId: number; need: number }[];
  plannedMinutes: number;
}

export interface ActiveSession {
  taskId: number;
  depth: Depth;
  plannedMin: number;
  startedAt: number;
  pausedAt: number | null;
  pausedMs: number;
  shrinks: number;
  levelAtStart: number;
  breakMin: number;
  phase: "focus" | "wrap" | "rest";
  frozenMs: number | null;
  restStartedAt: number | null;
  logged: number;
}
