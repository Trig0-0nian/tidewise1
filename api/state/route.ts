import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { checkins, sessions, tasks, users } from "@/db/schema";
import { addDays, isDay } from "@/lib/dates";
import { fail, getUserId, json, toCheckin, toSession, toTask } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const day = new URL(req.url).searchParams.get("day") ?? "";
  if (!isDay(day)) return fail("A valid day is required.");
  const userId = await getUserId(req);
  const since = addDays(day, -120);

  const [u, t, c, s] = await Promise.all([
    db.select().from(users).where(eq(users.id, userId)).limit(1),
    db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(asc(tasks.dueDate), asc(tasks.id)).limit(300),
    db
      .select()
      .from(checkins)
      .where(and(eq(checkins.userId, userId), gte(checkins.day, since)))
      .orderBy(desc(checkins.createdAt))
      .limit(600),
    db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, userId), gte(sessions.day, since)))
      .orderBy(desc(sessions.createdAt))
      .limit(1500),
  ]);

  return json({
    prefs: u[0]?.prefs ?? {},
    tasks: t.map(toTask),
    checkins: c.map(toCheckin),
    sessions: s.map(toSession),
  });
}
