import { Router, type IRouter } from "express";
import { eq, desc, inArray } from "drizzle-orm";
import { db, usersTable, notificationsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { getOrCreateUser } from "../lib/getOrCreateUser";

const router: IRouter = Router();

function userSummary(u: typeof usersTable.$inferSelect) {
  return { id: u.id, clerkId: u.clerkId, displayName: u.displayName, username: u.username, avatarUrl: u.avatarUrl, friendshipStatus: null };
}

router.get("/notifications", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const notifs = await db.select().from(notificationsTable)
    .where(eq(notificationsTable.userId, user.id))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(50);

  const actorIds = [...new Set(notifs.map(n => n.actorId).filter(Boolean) as number[])];
  const actors = actorIds.length > 0
    ? await db.select().from(usersTable).where(inArray(usersTable.id, actorIds))
    : [];
  const actorMap = new Map(actors.map(a => [a.id, a]));

  res.json(notifs.map(n => ({
    ...n,
    actor: n.actorId && actorMap.has(n.actorId) ? userSummary(actorMap.get(n.actorId)!) : null,
    createdAt: n.createdAt.toISOString(),
  })));
});

router.patch("/notifications/:notificationId/read", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const notifId = parseInt(req.params.notificationId);
  const [notif] = await db.update(notificationsTable)
    .set({ isRead: true })
    .where(eq(notificationsTable.id, notifId))
    .returning();

  res.json({ ...notif, actor: null, createdAt: notif.createdAt.toISOString() });
});

router.patch("/notifications/read-all", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const result = await db.update(notificationsTable)
    .set({ isRead: true })
    .where(eq(notificationsTable.userId, user.id))
    .returning();

  res.json({ count: result.length });
});

export default router;
