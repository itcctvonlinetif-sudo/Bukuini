import { getAuth, clerkClient } from "@clerk/express";
import { type Request } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export async function getOrCreateUser(req: Request) {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return null;

  const existing = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);

  if (existing.length > 0) {
    const user = existing[0];
    if (!user.avatarUrl) {
      try {
        const clerkUser = await clerkClient(req).users.getUser(clerkId);
        const imageUrl = clerkUser.imageUrl || null;
        if (imageUrl) {
          const [updated] = await db.update(usersTable)
            .set({ avatarUrl: imageUrl })
            .where(eq(usersTable.clerkId, clerkId))
            .returning();
          return updated;
        }
      } catch {
      }
    }
    return user;
  }

  let avatarUrl: string | null = null;
  let displayName = "bukuini User";
  try {
    const clerkUser = await clerkClient(req).users.getUser(clerkId);
    avatarUrl = clerkUser.imageUrl || null;
    const fullName = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim();
    if (fullName) displayName = fullName;
  } catch {
  }

  const username = `user_${clerkId.slice(-8)}`;
  const [created] = await db.insert(usersTable).values({
    clerkId,
    displayName,
    username,
    avatarUrl,
  }).returning();
  return created;
}
