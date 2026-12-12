import { eq } from "drizzle-orm";
import { db } from "@/db";
import { checkins, sessions, tasks, users } from "@/db/schema";
import { getUserId, toCheckin, toSession, toTask } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const userId = await getUserId(req);
  const [u, t, c, s] = await Promise.all([
    db.select().from(users).where(eq(users.id, userId)).limit(1),
    db.select().from(tasks).where(eq(tasks.userId, userId)),
    db.select().from(checkins).where(eq(checkins.userId, userId)),
    db.select().from(sessions).where(eq(sessions.userId, userId)),
  ]);
  const body = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      preferences: u[0]?.prefs ?? {},
      tasks: t.map(toTask),
      checkins: c.map(toCheckin),
      sessions: s.map(toSession),
    },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="tidewise-export.json"',
      "Cache-Control": "no-store",
    },
  });
}
