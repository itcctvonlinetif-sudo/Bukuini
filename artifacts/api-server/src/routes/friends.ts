import { Router, type IRouter } from "express";
import { eq, or, and, inArray, notInArray } from "drizzle-orm";
import { db, usersTable, friendRequestsTable, notificationsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { getOrCreateUser } from "../lib/getOrCreateUser";

const router: IRouter = Router();

function userSummary(u: typeof usersTable.$inferSelect) {
  return { id: u.id, clerkId: u.clerkId, displayName: u.displayName, username: u.username, avatarUrl: u.avatarUrl };
}

router.get("/friends", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const frs = await db.select().from(friendRequestsTable)
    .where(and(
      or(eq(friendRequestsTable.fromUserId, user.id), eq(friendRequestsTable.toUserId, user.id)),
      eq(friendRequestsTable.status, "accepted")
    ));

  const friendIds = frs.map(fr => fr.fromUserId === user.id ? fr.toUserId : fr.fromUserId);
  if (friendIds.length === 0) { res.json([]); return; }

  const friends = await db.select().from(usersTable).where(inArray(usersTable.id, friendIds));
  res.json(friends.map(f => ({ ...userSummary(f), friendshipStatus: "friends" })));
});

router.get("/friends/requests", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const requests = await db.select().from(friendRequestsTable)
    .where(and(eq(friendRequestsTable.toUserId, user.id), eq(friendRequestsTable.status, "pending")));

  const fromUserIds = requests.map(r => r.fromUserId);
  const fromUsers = fromUserIds.length > 0
    ? await db.select().from(usersTable).where(inArray(usersTable.id, fromUserIds))
    : [];
  const fromMap = new Map(fromUsers.map(u => [u.id, u]));

  res.json(requests.map(r => ({
    ...r,
    fromUser: r.fromUserId ? { ...userSummary(fromMap.get(r.fromUserId)!), friendshipStatus: "pending_received" } : null,
    toUser: null,
    createdAt: r.createdAt.toISOString(),
  })));
});

router.get("/friends/suggestions", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const existingFrs = await db.select().from(friendRequestsTable)
    .where(or(eq(friendRequestsTable.fromUserId, user.id), eq(friendRequestsTable.toUserId, user.id)));

  const excludeIds = new Set([user.id]);
  for (const fr of existingFrs) {
    excludeIds.add(fr.fromUserId);
    excludeIds.add(fr.toUserId);
  }

  const excludeArr = Array.from(excludeIds);
  const suggestions = await db.select().from(usersTable)
    .where(notInArray(usersTable.id, excludeArr))
    .limit(10);

  res.json(suggestions.map(u => ({ ...userSummary(u), friendshipStatus: "none" })));
});

router.post("/friends/request", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { toUserId } = req.body;
  if (!toUserId) { res.status(400).json({ error: "toUserId required" }); return; }

  const existing = await db.select().from(friendRequestsTable).where(
    or(
      and(eq(friendRequestsTable.fromUserId, user.id), eq(friendRequestsTable.toUserId, toUserId)),
      and(eq(friendRequestsTable.fromUserId, toUserId), eq(friendRequestsTable.toUserId, user.id))
    )
  ).limit(1);
  if (existing.length > 0) { res.status(400).json({ error: "Friend request already exists" }); return; }

  const [fr] = await db.insert(friendRequestsTable).values({
    fromUserId: user.id, toUserId, status: "pending",
  }).returning();

  await db.insert(notificationsTable).values({
    userId: toUserId, type: "friend_request", actorId: user.id,
  });

  const [fromUser] = await db.select().from(usersTable).where(eq(usersTable.id, user.id)).limit(1);
  const [toUser] = await db.select().from(usersTable).where(eq(usersTable.id, toUserId)).limit(1);

  res.status(201).json({
    ...fr,
    fromUser: fromUser ? { ...userSummary(fromUser), friendshipStatus: "pending_sent" } : null,
    toUser: toUser ? { ...userSummary(toUser), friendshipStatus: "pending_received" } : null,
    createdAt: fr.createdAt.toISOString(),
  });
});

router.patch("/friends/:requestId/accept", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const requestId = parseInt(req.params.requestId);
  const [fr] = await db.update(friendRequestsTable)
    .set({ status: "accepted", updatedAt: new Date() })
    .where(and(eq(friendRequestsTable.id, requestId), eq(friendRequestsTable.toUserId, user.id)))
    .returning();
  if (!fr) { res.status(404).json({ error: "Request not found" }); return; }

  await db.insert(notificationsTable).values({
    userId: fr.fromUserId, type: "friend_accept", actorId: user.id,
  });

  res.json({ ...fr, fromUser: null, toUser: null, createdAt: fr.createdAt.toISOString() });
});

router.patch("/friends/:requestId/decline", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const requestId = parseInt(req.params.requestId);
  const [fr] = await db.update(friendRequestsTable)
    .set({ status: "declined", updatedAt: new Date() })
    .where(and(eq(friendRequestsTable.id, requestId), eq(friendRequestsTable.toUserId, user.id)))
    .returning();
  if (!fr) { res.status(404).json({ error: "Request not found" }); return; }

  res.json({ ...fr, fromUser: null, toUser: null, createdAt: fr.createdAt.toISOString() });
});

router.delete("/friends/:requestId", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const requestId = parseInt(req.params.requestId);
  await db.delete(friendRequestsTable).where(and(
    eq(friendRequestsTable.id, requestId),
    or(eq(friendRequestsTable.fromUserId, user.id), eq(friendRequestsTable.toUserId, user.id))
  ));

  res.status(204).send();
});

export default router;
