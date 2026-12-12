import { z } from "zod";
import { db } from "@/db";
import { checkins } from "@/db/schema";
import { isDay } from "@/lib/dates";
import { fail, getUserId, json, toCheckin } from "@/lib/server";
import { TAGS } from "@/lib/types";

const tagIds: string[] = TAGS.map((t) => t.id);

const Body = z.object({
  day: z.string().refine(isDay),
  level: z.number().int().min(0).max(100),
  tags: z
    .array(z.string())
    .max(12)
    .transform((a) => [...new Set(a.filter((t) => tagIds.includes(t)))]),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("That check-in didn't look right.");
  const userId = await getUserId(req);
  const [row] = await db.insert(checkins).values({ userId, ...parsed.data }).returning();
  return json(toCheckin(row), 201);
}
