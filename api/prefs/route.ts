import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { fail, getUserId, json } from "@/lib/server";

const Body = z.object({
  theme: z.enum(["night", "paper", "contrast"]),
  font: z.enum(["default", "atkinson", "lexend"]),
  textScale: z.number().int().min(90).max(160),
  motion: z.enum(["auto", "calm", "full"]),
  sound: z.boolean(),
  haptics: z.boolean(),
  hideClock: z.boolean(),
});

export async function PUT(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Those settings didn't look right.");
  const userId = await getUserId(req);
  await db.update(users).set({ prefs: parsed.data }).where(eq(users.id, userId));
  return json(parsed.data);
}
