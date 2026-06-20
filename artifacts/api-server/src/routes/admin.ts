import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, usersTable, settingsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { getOrCreateUser } from "../lib/getOrCreateUser";

const router: IRouter = Router();

async function requireAdmin(req: any, res: any): Promise<boolean> {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return false; }
  if (!user.isAdmin) { res.status(403).json({ error: "Admin access required" }); return false; }
  return true;
}

router.get("/admin/users", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt));
  res.json(users.map(u => ({
    id: u.id,
    clerkId: u.clerkId,
    displayName: u.displayName,
    username: u.username,
    bio: u.bio,
    avatarUrl: u.avatarUrl,
    location: u.location,
    phone: u.phone,
    address: u.address,
    instagram: u.instagram,
    tiktok: u.tiktok,
    facebook: u.facebook,
    twitter: u.twitter,
    youtube: u.youtube,
    isAdmin: u.isAdmin,
    isOnboarded: u.isOnboarded,
    createdAt: u.createdAt.toISOString(),
  })));
});

router.delete("/admin/users/:userId", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const userId = parseInt(req.params.userId);
  if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

  await db.delete(usersTable).where(eq(usersTable.id, userId));
  res.status(204).send();
});

router.patch("/admin/users/:userId", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const userId = parseInt(req.params.userId);
  if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

  const { isAdmin } = req.body;
  const [updated] = await db.update(usersTable)
    .set({ isAdmin: !!isAdmin })
    .where(eq(usersTable.id, userId))
    .returning();

  res.json({ id: updated.id, isAdmin: updated.isAdmin });
});

router.get("/landing-settings", async (_req, res) => {
  const rows = await db.select().from(settingsTable);
  const result: Record<string, string> = {};
  for (const row of rows) {
    if (row.key && row.value != null) result[row.key] = row.value;
  }
  res.json(result);
});

router.get("/admin/settings", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const rows = await db.select().from(settingsTable);
  const result: Record<string, string> = {};
  for (const row of rows) {
    if (row.key && row.value != null) result[row.key] = row.value;
  }
  res.json(result);
});

router.patch("/admin/settings", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const updates: Record<string, string> = req.body;
  for (const [key, value] of Object.entries(updates)) {
    await db.insert(settingsTable)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({ target: settingsTable.key, set: { value, updatedAt: new Date() } });
  }

  const rows = await db.select().from(settingsTable);
  const result: Record<string, string> = {};
  for (const row of rows) {
    if (row.key && row.value != null) result[row.key] = row.value;
  }
  res.json(result);
});

export default router;
