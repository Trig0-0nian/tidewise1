import { z } from "zod";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { isDay } from "@/lib/dates";
import { fail, getUserId, json, toTask } from "@/lib/server";
import { KINDS } from "@/lib/types";

const TaskBody = z.object({
  title: z.string().trim().min(1).max(140),
  course: z.string().trim().max(60).default(""),
  kind: z.enum(KINDS).default("other"),
  dueDate: z.string().refine(isDay),
  totalMinutes: z.number().int().min(10).max(6000),
});

export async function POST(req: Request) {
  const parsed = TaskBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Give it a name, a due date and a time estimate of at least 10 minutes.");
  const userId = await getUserId(req);
  const [row] = await db.insert(tasks).values({ userId, ...parsed.data }).returning();
  return json(toTask(row), 201);
}
