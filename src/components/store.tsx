"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { toDay } from "@/lib/dates";
import { configureFeedback } from "@/lib/feedback";
import type { ActiveSession, Checkin, Depth, Kind, Prefs, SessionLog, Task } from "@/lib/types";
import { DEFAULT_PREFS } from "@/lib/types";

export interface TaskInput {
  title: string;
  course: string;
  kind: Kind;
  dueDate: string;
  totalMinutes: number;
}

export interface LogInput {
  taskId: number | null;
  depth: Depth;
  plannedMinutes: number;
  actualMinutes: number;
  levelAtStart: number;
  shrinks: number;
  finished: boolean;
  extendBy: number;
}

interface Toast {
  id: number;
  text: string;
}

interface Store {
  ready: boolean;
  loadError: string | null;
  today: string;
  prefs: Prefs;
  reduced: boolean;
  tasks: Task[];
  checkins: Checkin[];
  sessions: SessionLog[];
  todayCheckin: Checkin | null;
  active: ActiveSession | null;
  toasts: Toast[];
  comfortOpen: boolean;
  setComfortOpen: (v: boolean) => void;
  notify: (text: string) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  saveCheckin: (level: number, tags: string[]) => Promise<void>;
  addTask: (input: TaskInput) => Promise<Task>;
  updateTask: (id: number, patch: Partial<TaskInput> & { status?: "open" | "done" }) => Promise<void>;
  removeTask: (id: number) => Promise<void>;
  startSession: (s: Omit<ActiveSession, "startedAt" | "pausedAt" | "pausedMs" | "phase" | "frozenMs" | "restStartedAt" | "logged" | "shrinks">) => void;
  patchActive: (p: Partial<ActiveSession>) => void;
  endActive: () => void;
  logSession: (input: LogInput) => Promise<void>;
  loadSample: () => Promise<void>;
  clearSample: () => Promise<void>;
  eraseAll: () => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Something went wrong. Try again.");
  return data as T;
}

const PREF_KEY = "tw_prefs";
const ACTIVE_KEY = "tw_active";

function readLocalPrefs(): Prefs {
  try {
    return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(PREF_KEY) ?? "{}") as Partial<Prefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [today, setToday] = useState<string>(() => toDay());
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [osReduced, setOsReduced] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [sessions, setSessions] = useState<SessionLog[]>([]);
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [comfortOpen, setComfortOpen] = useState(false);
  const prefsDirty = useRef(false);
  const toastId = useRef(0);

  const notify = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const reload = useCallback(async () => {
    try {
      const d = await api<{ prefs: Partial<Prefs>; tasks: Task[]; checkins: Checkin[]; sessions: SessionLog[] }>(
        `/api/state?day=${toDay()}`,
      );
      setTasks(d.tasks);
      setCheckins(d.checkins);
      setSessions(d.sessions);
      if (Object.keys(d.prefs).length > 0 && !prefsDirty.current) {
        const merged = { ...DEFAULT_PREFS, ...d.prefs };
        setPrefsState(merged);
        try {
          localStorage.setItem(PREF_KEY, JSON.stringify(merged));
        } catch {
          /* private mode */
        }
      }
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Couldn't load your data.");
    } finally {
      setReady(true);
    }
  }, []);

  // First load: local prefs for an instant paint, then the server.
  useEffect(() => {
    setPrefsState(readLocalPrefs());
    try {
      const raw = localStorage.getItem(ACTIVE_KEY);
      if (raw) {
        const a = JSON.parse(raw) as ActiveSession;
        if (a && typeof a.startedAt === "number" && Date.now() - a.startedAt < 1000 * 60 * 60 * 10) setActive(a);
        else localStorage.removeItem(ACTIVE_KEY);
      }
    } catch {
      /* ignore */
    }
    void reload();
  }, [reload]);

  // Reduced motion follows the OS unless overridden.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setOsReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const reduced = prefs.motion === "calm" || (prefs.motion === "auto" && osReduced);

  // Apply preferences to the document and the feedback layer.
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = prefs.theme;
    el.dataset.font = prefs.font;
    el.dataset.motion = prefs.motion;
    el.style.setProperty("--scale", String(prefs.textScale / 100));
    configureFeedback({ sound: prefs.sound, haptics: prefs.haptics });
  }, [prefs]);

  // Save preference edits to the server, debounced.
  useEffect(() => {
    if (!prefsDirty.current) return;
    const t = window.setTimeout(() => {
      void api("/api/prefs", { method: "PUT", body: JSON.stringify(prefs) }).catch(() => undefined);
    }, 600);
    return () => window.clearTimeout(t);
  }, [prefs]);

  // Roll the day over at midnight without a reload.
  useEffect(() => {
    const id = window.setInterval(() => {
      const d = toDay();
      setToday((prev) => (prev === d ? prev : d));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Persist the running session so a refresh never loses it.
  useEffect(() => {
    try {
      if (active) localStorage.setItem(ACTIVE_KEY, JSON.stringify(active));
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      /* ignore */
    }
  }, [active]);

  const todayCheckin = useMemo(() => {
    const mine = checkins.filter((c) => c.day === today);
    if (mine.length === 0) return null;
    return mine.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
  }, [checkins, today]);

  useEffect(() => {
    document.documentElement.style.setProperty("--tide", String((todayCheckin?.level ?? 50) / 100));
  }, [todayCheckin]);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    prefsDirty.current = true;
    setPrefsState((prev) => {
      const next = { ...prev, ...p };
      try {
        localStorage.setItem(PREF_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const saveCheckin = useCallback(
    async (level: number, tags: string[]) => {
      const row = await api<Checkin>("/api/checkin", { method: "POST", body: JSON.stringify({ day: today, level, tags }) });
      setCheckins((c) => [row, ...c]);
    },
    [today],
  );

  const addTask = useCallback(async (input: TaskInput) => {
    const row = await api<Task>("/api/tasks", { method: "POST", body: JSON.stringify(input) });
    setTasks((t) => [...t, row].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id));
    return row;
  }, []);

  const updateTask = useCallback<Store["updateTask"]>(async (id, patch) => {
    const row = await api<Task>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    setTasks((t) => t.map((x) => (x.id === id ? row : x)).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id));
  }, []);

  const removeTask = useCallback(async (id: number) => {
    await api(`/api/tasks/${id}`, { method: "DELETE" });
    setTasks((t) => t.filter((x) => x.id !== id));
  }, []);

  const startSession = useCallback<Store["startSession"]>((s) => {
    setActive({
      ...s,
      startedAt: Date.now(),
      pausedAt: null,
      pausedMs: 0,
      shrinks: 0,
      phase: "focus",
      frozenMs: null,
      restStartedAt: null,
      logged: 0,
    });
  }, []);

  const patchActive = useCallback((p: Partial<ActiveSession>) => setActive((a) => (a ? { ...a, ...p } : a)), []);
  const endActive = useCallback(() => setActive(null), []);

  const logSession = useCallback(
    async (input: LogInput) => {
      const res = await api<{ session: SessionLog; task: Task | null }>("/api/sessions", {
        method: "POST",
        body: JSON.stringify({ ...input, day: today }),
      });
      setSessions((s) => [res.session, ...s]);
      if (res.task) setTasks((t) => t.map((x) => (x.id === res.task?.id ? (res.task as Task) : x)));
    },
    [today],
  );

  const loadSample = useCallback(async () => {
    await api("/api/seed", { method: "POST", body: JSON.stringify({ today }) });
    await reload();
    notify("Four weeks of sample history loaded.");
  }, [today, reload, notify]);

  const clearSample = useCallback(async () => {
    await api("/api/seed", { method: "DELETE" });
    await reload();
    notify("Sample data removed.");
  }, [reload, notify]);

  const eraseAll = useCallback(async () => {
    await api("/api/me", { method: "DELETE" });
    prefsDirty.current = false;
    try {
      localStorage.removeItem(PREF_KEY);
      localStorage.removeItem(ACTIVE_KEY);
    } catch {
      /* ignore */
    }
    setActive(null);
    setPrefsState(DEFAULT_PREFS);
    await reload();
    notify("Everything on this device has been erased.");
  }, [reload, notify]);

  const value: Store = {
    ready,
    loadError,
    today,
    prefs,
    reduced,
    tasks,
    checkins,
    sessions,
    todayCheckin,
    active,
    toasts,
    comfortOpen,
    setComfortOpen,
    notify,
    setPrefs,
    saveCheckin,
    addTask,
    updateTask,
    removeTask,
    startSession,
    patchActive,
    endActive,
    logSession,
    loadSample,
    clearSample,
    eraseAll,
    reload,
  };

  return (
    <Ctx.Provider value={value}>
      <MotionConfig reducedMotion={reduced ? "always" : "never"}>{children}</MotionConfig>
    </Ctx.Provider>
  );
}
