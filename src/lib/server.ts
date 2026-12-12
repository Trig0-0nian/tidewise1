import { cookies } from "next/headers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { checkins as checkinsT, sessions as sessionsT, tasks as tasksT } from "@/db/schema";
import type { Checkin, Kind, Depth, SessionLog, Task } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Anonymous, per-device identity. No accounts, no email, nothing to leak. */
export async function getUserId(req: Request): Promise<string> {
  const jar = await cookies();
  let id = jar.get("tw_id")?.value;
  if (!id || !UUID.test(id)) {
    id = crypto.randomUUID();
    jar.set("tw_id", id, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.headers.get("x-forwarded-proto") === "https",
      path: "/",
      maxAge: 60 * 60 * 24 * 730,
    });
  }
  await db.insert(users).values({ id }).onConflictDoNothing();
  return id;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(message: string, status = 400) {
  return json({ error: message }, status);
}

export const toTask = (r: typeof tasksT.$inferSelect): Task => ({
  id: r.id,
  title: r.title,
  course: r.course,
  kind: r.kind as Kind,
  dueDate: r.dueDate,
  totalMinutes: r.totalMinutes,
  doneMinutes: r.doneMinutes,
  status: r.status === "done" ? "done" : "open",
  isSample: r.isSample,
  createdAt: r.createdAt.toISOString(),
  completedAt: r.completedAt ? r.completedAt.toISOString() : null,
});

export const toCheckin = (r: typeof checkinsT.$inferSelect): Checkin => ({
  id: r.id,
  day: r.day,
  level: r.level,
  tags: r.tags,
  isSample: r.isSample,
  createdAt: r.createdAt.toISOString(),
});

export const toSession = (r: typeof sessionsT.$inferSelect): SessionLog => ({
  id: r.id,
  taskId: r.taskId,
  day: r.day,
  depth: r.depth as Depth,
  plannedMinutes: r.plannedMinutes,
  actualMinutes: r.actualMinutes,
  levelAtStart: r.levelAtStart,
  shrinks: r.shrinks,
  isSample: r.isSample,
  createdAt: r.createdAt.toISOString(),
});
