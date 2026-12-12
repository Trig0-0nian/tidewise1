import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { checkins, sessions, tasks } from "@/db/schema";
import { addDays, isDay, weekday } from "@/lib/dates";
import { budgetFor } from "@/lib/planner";
import { fail, getUserId, json } from "@/lib/server";
import type { Depth } from "@/lib/types";

const Body = z.object({ today: z.string().refine(isDay) });

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const depthOf = (m: number): Depth => (m <= 15 ? "shallow" : m <= 30 ? "steady" : "deep");

/** Load a believable four weeks so the log, forecasts and signals have something to say. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("A valid day is required.");
  const { today } = parsed.data;
  const userId = await getUserId(req);
  const rand = rng(20260);

  await db.transaction(async (tx) => {
    await tx.delete(sessions).where(and(eq(sessions.userId, userId), eq(sessions.isSample, true)));
    await tx.delete(checkins).where(and(eq(checkins.userId, userId), eq(checkins.isSample, true)));
    await tx.delete(tasks).where(and(eq(tasks.userId, userId), eq(tasks.isSample, true)));

    const defs = [
      { title: "Lab report: enzyme kinetics", course: "Biochemistry", kind: "write", due: 3, total: 300, done: 90 },
      { title: "Chapters 7 to 9, aggregate demand", course: "Economics 201", kind: "read", due: 2, total: 150, done: 30 },
      { title: "Problem set 5: eigenvalues", course: "Linear Algebra", kind: "solve", due: 5, total: 180, done: 45 },
      { title: "Cranial nerves deck", course: "Anatomy", kind: "memorize", due: 9, total: 120, done: 60 },
      { title: "Group talk: transit and housing", course: "Urban Planning", kind: "prepare", due: 12, total: 240, done: 0 },
    ] as const;
    const made = await tx
      .insert(tasks)
      .values(
        defs.map((d) => ({
          userId,
          title: d.title,
          course: d.course,
          kind: d.kind,
          dueDate: addDays(today, d.due),
          totalMinutes: d.total,
          doneMinutes: d.done,
          isSample: true,
        })),
      )
      .returning({ id: tasks.id });

    const cRows: (typeof checkins.$inferInsert)[] = [];
    const sRows: (typeof sessions.$inferInsert)[] = [];
    for (let i = 27; i >= 1; i--) {
      const day = addDays(today, -i);
      const dow = weekday(day);
      const effect = [-14, 2, 5, 8, 3, -2, -6][dow];
      const trend = i <= 7 ? -15 : 0;
      const level = Math.round(Math.min(96, Math.max(6, 60 + effect + trend + (rand() - 0.5) * 24)));
      if (rand() < 0.06) continue; // a day with no check-in
      const tags: string[] = [];
      if (level < 42 && rand() < 0.75) tags.push("slept-badly");
      if (level < 35 && rand() < 0.4) tags.push("anxious");
      if (level < 30 && rand() < 0.3) tags.push("overloaded");
      if (level > 68 && rand() < 0.6) tags.push("slept-well");
      if (level > 78 && rand() < 0.5) tags.push("sharp");
      const at = new Date(`${day}T09:00:00Z`);
      cRows.push({ userId, day, level, tags, isSample: true, createdAt: at });

      const budget = budgetFor(level);
      if (budget === 0) continue;
      const push = i === 4 || i === 3 || i === 2 ? 1.5 : 0.55 + rand() * 0.5;
      let worked = Math.round((budget * push) / 5) * 5;
      let n = 0;
      while (worked >= 10 && n < 8) {
        const cap = level < 30 ? 15 : level < 55 ? 25 : 40;
        const m = Math.min(worked, cap);
        sRows.push({
          userId,
          taskId: made[Math.floor(rand() * made.length)].id,
          day,
          depth: depthOf(m),
          plannedMinutes: m,
          actualMinutes: m,
          levelAtStart: level,
          shrinks: level < 30 && rand() < 0.3 ? 1 : 0,
          isSample: true,
          createdAt: new Date(`${day}T${String(10 + n * 2).padStart(2, "0")}:00:00Z`),
        });
        worked -= m;
        n++;
      }
    }
    if (cRows.length) await tx.insert(checkins).values(cRows);
    if (sRows.length) await tx.insert(sessions).values(sRows);
  });

  return json({ ok: true }, 201);
}

export async function DELETE(req: Request) {
  const userId = await getUserId(req);
  await db.transaction(async (tx) => {
    await tx.delete(sessions).where(and(eq(sessions.userId, userId), eq(sessions.isSample, true)));
    await tx.delete(checkins).where(and(eq(checkins.userId, userId), eq(checkins.isSample, true)));
    await tx.delete(tasks).where(and(eq(tasks.userId, userId), eq(tasks.isSample, true)));
  });
  return json({ ok: true });
}
