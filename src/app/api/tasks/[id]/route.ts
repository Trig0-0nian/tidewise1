import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { isDay } from "@/lib/dates";
import { fail, getUserId, json, toTask } from "@/lib/server";
import { KINDS } from "@/lib/types";

const Patch = z.object({
  title: z.string().trim().min(1).max(140).optional(),
  course: z.string().trim().max(60).optional(),
  kind: z.enum(KINDS).optional(),
  dueDate: z.string().refine(isDay).optional(),
  totalMinutes: z.number().int().min(10).max(6000).optional(),
  status: z.enum(["open", "done"]).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isInteger(id)) return fail("Unknown task.", 404);
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("That change didn't look right.");
  const userId = await getUserId(req);
  const { status, ...rest } = parsed.data;
  const set: Partial<typeof tasks.$inferInsert> = { ...rest };
  if (status === "done") {
    set.status = "done";
    set.completedAt = new Date();
  } else if (status === "open") {
    set.status = "open";
    set.completedAt = null;
  }
  if (Object.keys(set).length === 0) return fail("Nothing to change.");
  const [row] = await db
    .update(tasks)
    .set(set)
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
    .returning();
  if (!row) return fail("Unknown task.", 404);
  return json(toTask(row));
}

export async function DELETE(req: Request, ctx: Ctx) {
  const { id: raw } = await ctx.params;
  const id = Number(raw);
  if (!Number.isInteger(id)) return fail("Unknown task.", 404);
  const userId = await getUserId(req);
  const res = await db
    .delete(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
    .returning({ id: tasks.id });
  if (res.length === 0) return fail("Unknown task.", 404);
  return json({ ok: true });
}
