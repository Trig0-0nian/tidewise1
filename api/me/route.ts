import { eq } from "drizzle-orm";
import { db } from "@/db";
import { checkins, sessions, tasks, users } from "@/db/schema";
import { getUserId, json } from "@/lib/server";

/** Erase everything this device has stored. */
export async function DELETE(req: Request) {
  const userId = await getUserId(req);
  await db.transaction(async (tx) => {
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.delete(checkins).where(eq(checkins.userId, userId));
    await tx.delete(tasks).where(eq(tasks.userId, userId));
    await tx.update(users).set({ prefs: {} }).where(eq(users.id, userId));
  });
  return json({ ok: true });
}
