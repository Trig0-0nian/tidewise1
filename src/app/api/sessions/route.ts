import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { sessions, tasks } from "@/db/schema";
import { isDay } from "@/lib/dates";
import { fail, getUserId, json, toSession, toTask } from "@/lib/server";
import { DEPTHS } from "@/lib/types";

const Body = z.object({
  taskId: z.number().int().nullable(),
  day: z.string().refine(isDay),
  depth: z.enum(DEPTHS),
  plannedMinutes: z.number().int().min(1).max(240),
  actualMinutes: z.number().int().min(1).max(480),
  levelAtStart: z.number().int().min(0).max(100),
  shrinks: z.number().int().min(0).max(20).default(0),
  finished: z.boolean().default(false),
  extendBy: z.number().int().min(0).max(600).default(0),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("That session didn't look right.");
  const { finished, extendBy, ...data } = parsed.data;
  const userId = await getUserId(req);

  const result = await db.transaction(async (tx) => {
    const [session] = await tx.insert(sessions).values({ userId, ...data }).returning();
    let task = null;
    if (data.taskId !== null) {
      const [row] = await tx
        .update(tasks)
        .set({
          doneMinutes: sql`${tasks.doneMinutes} + ${data.actualMinutes}`,
          totalMinutes: sql`${tasks.totalMinutes} + ${extendBy}`,
          ...(finished ? { status: "done", completedAt: new Date() } : {}),
        })
        .where(and(eq(tasks.id, data.taskId), eq(tasks.userId, userId)))
        .returning();
      task = row ?? null;
    }
    return { session, task };
  });

  return json({ session: toSession(result.session), task: result.task ? toTask(result.task) : null }, 201);
}
