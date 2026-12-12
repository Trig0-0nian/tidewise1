import { addDays, diffDays, formatMinutes, weekday, weekdayName } from "./dates";
import type { Block, Checkin, Depth, Plan, SessionLog, Task } from "./types";
import { TAGS } from "./types";

/* ------------------------------------------------------------------ */
/* Capacity                                                            */
/* ------------------------------------------------------------------ */

/** Minutes of real focus a given level can support. Below 10 the plan is rest. */
export function budgetFor(level: number): number {
  const l = clamp(level, 0, 100);
  if (l < 10) return 0;
  return Math.round((10 + Math.pow(l / 100, 1.35) * 230) / 5) * 5;
}

/** Longest single block that's kind to the current level. */
export function maxBlock(level: number): number {
  if (level < 30) return 15;
  if (level < 55) return 25;
  if (level < 80) return 40;
  return 50;
}

export function breakFor(level: number): number {
  if (level < 35) return 10;
  if (level < 65) return 7;
  return 5;
}

export function depthFor(minutes: number): Depth {
  if (minutes <= 15) return "shallow";
  if (minutes <= 30) return "steady";
  return "deep";
}

export function levelWord(level: number): string {
  if (level < 10) return "Running on empty";
  if (level < 25) return "Very low";
  if (level < 40) return "Low";
  if (level < 60) return "Middling";
  if (level < 80) return "Good";
  if (level < 92) return "Strong";
  return "Brimming";
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const remaining = (t: Task) => Math.max(0, t.totalMinutes - t.doneMinutes);

/* ------------------------------------------------------------------ */
/* Daily series                                                        */
/* ------------------------------------------------------------------ */

export interface DayPoint {
  day: string;
  level: number | null;
  tags: string[];
  minutes: number;
  budget: number | null;
}

export function latestPerDay(checkins: Checkin[]): Map<string, Checkin> {
  const map = new Map<string, Checkin>();
  const sorted = [...checkins].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const c of sorted) map.set(c.day, c);
  return map;
}

export function dailySeries(checkins: Checkin[], sessions: SessionLog[], today: string, n: number): DayPoint[] {
  const per = latestPerDay(checkins);
  const mins = new Map<string, number>();
  for (const s of sessions) mins.set(s.day, (mins.get(s.day) ?? 0) + s.actualMinutes);
  const out: DayPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const c = per.get(day);
    out.push({
      day,
      level: c ? c.level : null,
      tags: c ? c.tags : [],
      minutes: mins.get(day) ?? 0,
      budget: c ? budgetFor(c.level) : null,
    });
  }
  return out;
}

/** What a typical day gives you, from the last two weeks of check-ins. */
export function typicalCapacity(checkins: Checkin[], today: string): number {
  const pts = dailySeries(checkins, [], today, 14).filter((p) => p.level !== null);
  if (pts.length < 3) return Math.round((budgetFor(55) * 0.9) / 5) * 5;
  const mean = pts.reduce((a, p) => a + budgetFor(p.level as number), 0) / pts.length;
  return Math.round((mean * 0.9) / 5) * 5;
}

/* ------------------------------------------------------------------ */
/* Today's plan                                                        */
/* ------------------------------------------------------------------ */

function split(total: number, cap: number): number[] {
  if (total <= cap) return [total];
  const n = Math.ceil(total / cap);
  const base = Math.floor(total / n / 5) * 5;
  const arr: number[] = Array(n).fill(base);
  let rem = total - base * n;
  let i = 0;
  while (rem > 0) {
    const add = Math.min(5, rem);
    arr[i % n] += add;
    rem -= add;
    i++;
  }
  return arr;
}

function openTasks(tasks: Task[]): Task[] {
  return tasks
    .filter((t) => t.status === "open" && remaining(t) > 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || remaining(b) - remaining(a));
}

export function buildPlan(opts: { tasks: Task[]; level: number; today: string; sessions: SessionLog[] }): Plan {
  const { tasks, level, today, sessions } = opts;
  const budget = budgetFor(level);
  const cap = maxBlock(level);
  const todays = sessions.filter((s) => s.day === today);
  const doneToday = todays.reduce((a, s) => a + s.actualMinutes, 0);
  const doneByTask = new Map<number, number>();
  for (const s of todays) if (s.taskId !== null) doneByTask.set(s.taskId, (doneByTask.get(s.taskId) ?? 0) + s.actualMinutes);

  const rest = budget === 0;
  let left = Math.max(0, budget - doneToday);
  const ordered = openTasks(tasks);

  const blocks: Block[] = [];
  const deferred: Plan["deferred"] = [];
  const allocated = new Map<number, number>();

  for (const t of ordered) {
    const rem = remaining(t);
    const doneHere = doneByTask.get(t.id) ?? 0;
    const daysLeft = Math.max(1, diffDays(t.dueDate, today) + 1);
    const share = Math.ceil((rem + doneHere) / daysLeft / 5) * 5;
    const need = Math.max(0, Math.min(rem, share - doneHere));
    if (need === 0) continue;

    let alloc = Math.min(need, left);
    if (alloc < 10 && alloc < rem) alloc = left >= 10 ? Math.min(10, rem) : 0;
    if (alloc <= 0 || rest) {
      deferred.push({ taskId: t.id, need });
      continue;
    }
    const sizes = split(alloc, cap);
    sizes.forEach((m, i) =>
      blocks.push({ id: `${t.id}-${i}`, taskId: t.id, minutes: m, depth: depthFor(m), part: i + 1, parts: sizes.length, stretch: false }),
    );
    left -= alloc;
    allocated.set(t.id, alloc);
    if (alloc < need) deferred.push({ taskId: t.id, need: need - alloc });
  }

  // Anything left in the tank goes to optional stretch blocks, never more than two.
  const stretch: Block[] = [];
  if (!rest) {
    for (const t of ordered) {
      if (stretch.length >= 2 || left < 10) break;
      const extra = Math.min(left, remaining(t) - (allocated.get(t.id) ?? 0), cap);
      if (extra < 10 && extra < remaining(t) - (allocated.get(t.id) ?? 0)) continue;
      if (extra <= 0) continue;
      const m = Math.floor(extra / 5) * 5 || extra;
      stretch.push({ id: `${t.id}-s${stretch.length}`, taskId: t.id, minutes: m, depth: depthFor(m), part: 1, parts: 1, stretch: true });
      left -= m;
    }
  }

  // On a rest day, offer one tiny optional touch on whatever is closest to due.
  let touch: Block | null = null;
  if (rest && ordered.length > 0) {
    const t = ordered[0];
    const m = Math.min(10, remaining(t));
    touch = { id: `${t.id}-touch`, taskId: t.id, minutes: m, depth: "shallow", part: 1, parts: 1, stretch: true };
  }

  return {
    level,
    budget,
    doneToday,
    left: Math.max(0, budget - doneToday),
    rest,
    breakMin: breakFor(level),
    blocks,
    stretch,
    touch,
    deferred,
    plannedMinutes: blocks.reduce((a, b) => a + b.minutes, 0),
  };
}

/* ------------------------------------------------------------------ */
/* Deadline forecast                                                   */
/* ------------------------------------------------------------------ */

export type RiskStatus = "clear" | "tight" | "risk" | "overdue";

export interface TaskForecast {
  taskId: number;
  status: RiskStatus;
  finishDay: string | null;
  slackDays: number;
  lateDays: number;
}

export interface Forecast {
  byTask: Record<number, TaskForecast>;
  days: { day: string; capacity: number; used: number }[];
  typical: number;
}

export function forecast(opts: {
  tasks: Task[];
  today: string;
  todayBudget: number | null;
  doneToday: number;
  typical: number;
  horizon?: number;
}): Forecast {
  const { tasks, today, todayBudget, doneToday, typical } = opts;
  const horizon = opts.horizon ?? 60;
  const ordered = openTasks(tasks).sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || remaining(a) - remaining(b),
  );
  const rem = new Map<number, number>(ordered.map((t) => [t.id, remaining(t)]));
  const finishIdx = new Map<number, number>();
  const days: Forecast["days"] = [];

  for (let i = 0; i < horizon && finishIdx.size < ordered.length; i++) {
    const capacity = i === 0 ? (todayBudget === null ? typical : Math.max(0, todayBudget - doneToday)) : typical;
    let cap = capacity;
    let used = 0;
    for (const t of ordered) {
      const r = rem.get(t.id) ?? 0;
      if (r <= 0 || cap <= 0) continue;
      const u = Math.min(cap, r);
      rem.set(t.id, r - u);
      cap -= u;
      used += u;
      if (r - u === 0) finishIdx.set(t.id, i);
    }
    days.push({ day: addDays(today, i), capacity, used });
  }
  while (days.length < 14) {
    const i = days.length;
    days.push({ day: addDays(today, i), capacity: typical, used: 0 });
  }

  const byTask: Record<number, TaskForecast> = {};
  for (const t of ordered) {
    const dueIdx = diffDays(t.dueDate, today);
    const fi = finishIdx.has(t.id) ? (finishIdx.get(t.id) as number) : null;
    let status: RiskStatus;
    let lateDays = 0;
    let slack = 0;
    if (dueIdx < 0) {
      status = "overdue";
      lateDays = fi === null ? horizon : fi;
    } else if (fi === null || fi > dueIdx) {
      status = "risk";
      lateDays = (fi ?? horizon) - dueIdx;
    } else if (fi === dueIdx) {
      status = "tight";
    } else {
      status = "clear";
      slack = dueIdx - fi;
    }
    byTask[t.id] = { taskId: t.id, status, finishDay: fi === null ? null : addDays(today, fi), slackDays: slack, lateDays };
  }
  return { byTask, days: days.slice(0, 14), typical };
}

/* ------------------------------------------------------------------ */
/* Signals & insights                                                  */
/* ------------------------------------------------------------------ */

export interface Signal {
  id: string;
  tone: "care" | "note" | "good";
  title: string;
  body: string;
}

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

export function signals(checkins: Checkin[], sessions: SessionLog[], today: string): Signal[] {
  const out: Signal[] = [];
  const series = dailySeries(checkins, sessions, today, 21);
  const last7 = series.slice(-7);
  const prev7 = series.slice(-14, -7);

  // Pushing well past what the day could hold, repeatedly.
  const over = last7.filter((p) => p.budget !== null && p.minutes >= 30 && p.minutes > p.budget * 1.3);
  if (over.length >= 3) {
    out.push({
      id: "overreach",
      tone: "care",
      title: "You've been running past your limit",
      body: `On ${over.length} of the last 7 days you worked well beyond what your check-in said you had. That debt is usually paid back later, with interest. A lighter day soon would help.`,
    });
  }

  // Trend down week on week.
  const l7 = last7.filter((p) => p.level !== null).map((p) => p.level as number);
  const lp = prev7.filter((p) => p.level !== null).map((p) => p.level as number);
  if (l7.length >= 3 && lp.length >= 3) {
    const drop = mean(lp) - mean(l7);
    if (drop >= 15) {
      out.push({
        id: "falling",
        tone: "care",
        title: "Your levels have been sliding",
        body: `Your average is ${Math.round(mean(l7))} this week, down from ${Math.round(mean(lp))} the week before. Worth asking what changed, and whether a deadline can move.`,
      });
    } else if (drop <= -12) {
      out.push({
        id: "rising",
        tone: "good",
        title: "You're recovering",
        body: `Your average is up from ${Math.round(mean(lp))} to ${Math.round(mean(l7))}. Keep the load steady while it builds.`,
      });
    }
  }

  // Consecutive low days.
  let streak = 0;
  for (let i = series.length - 1; i >= 0; i--) {
    const p = series[i];
    if (p.level === null) {
      if (i === series.length - 1) continue;
      break;
    }
    if (p.level <= 30) streak++;
    else break;
  }
  if (streak >= 3) {
    out.push({
      id: "low-streak",
      tone: "care",
      title: `${streak} low days in a row`,
      body: "That's more than a bad day. If it keeps up, talk to someone you trust, or your campus wellbeing or disability service. It's also a reasonable moment to ask for more time on something.",
    });
  }

  // No lighter day for over a week.
  let run = 0;
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i].minutes >= 45) run++;
    else if (i === series.length - 1) continue;
    else break;
  }
  if (run >= 8) {
    out.push({
      id: "no-rest",
      tone: "note",
      title: `${run} days of solid work without a break`,
      body: "Rest isn't a reward for finishing. It's part of how the work gets done. Pick a day this week and keep it light.",
    });
  }

  return out;
}

export function insights(checkins: Checkin[], today: string): Signal[] {
  const out: Signal[] = [];
  const per = [...latestPerDay(checkins).values()].filter((c) => c.day <= today);
  if (per.length < 10) return out;

  // Weekday rhythm
  const byDow: number[][] = Array.from({ length: 7 }, () => []);
  for (const c of per) byDow[weekday(c.day)].push(c.level);
  const avgs = byDow.map((a, i) => ({ i, n: a.length, v: a.length ? mean(a) : NaN })).filter((x) => x.n >= 2);
  if (avgs.length >= 5) {
    const hi = avgs.reduce((a, b) => (b.v > a.v ? b : a));
    const lo = avgs.reduce((a, b) => (b.v < a.v ? b : a));
    if (hi.v - lo.v >= 12) {
      out.push({
        id: "weekday",
        tone: "note",
        title: `${weekdayName(hi.i)}s are your strong days`,
        body: `Your tide averages ${Math.round(hi.v)} on ${weekdayName(hi.i)}s and ${Math.round(lo.v)} on ${weekdayName(lo.i)}s. Put the heavy work where it fits.`,
      });
    }
  }

  // Tags that travel with low days
  const found: { label: string; w: number; wo: number; diff: number }[] = [];
  for (const tag of TAGS) {
    const withT = per.filter((c) => c.tags.includes(tag.id)).map((c) => c.level);
    const without = per.filter((c) => !c.tags.includes(tag.id)).map((c) => c.level);
    if (withT.length >= 4 && without.length >= 4) {
      const d = mean(withT) - mean(without);
      if (Math.abs(d) >= 12) found.push({ label: tag.label, w: mean(withT), wo: mean(without), diff: d });
    }
  }
  found.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  for (const f of found.slice(0, 2)) {
    out.push({
      id: `tag-${f.label}`,
      tone: "note",
      title: f.diff < 0 ? `“${f.label}” days run lower` : `“${f.label}” days run higher`,
      body: `When you tag it, your tide averages ${Math.round(f.w)}. Without it, ${Math.round(f.wo)}.`,
    });
  }
  return out;
}

export function describeBudget(level: number): string {
  const b = budgetFor(level);
  return b === 0 ? "Rest is the plan" : `About ${formatMinutes(b)} of focus`;
}
