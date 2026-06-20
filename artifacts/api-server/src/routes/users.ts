import { Router, type IRouter } from "express";
import { eq, ilike, or, ne, sql } from "drizzle-orm";
import { db, usersTable, postsTable, friendRequestsTable, postLikesTable } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { getOrCreateUser } from "../lib/getOrCreateUser";

const router: IRouter = Router();

router.get("/users/me", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const [stats] = await db.select({
      friendCount: sql<number>`count(distinct case when ${friendRequestsTable.status} = 'accepted' then ${friendRequestsTable.id} end)::int`,
      postCount: sql<number>`count(distinct ${postsTable.id})::int`,
    })
      .from(usersTable)
      .leftJoin(friendRequestsTable, or(
        eq(friendRequestsTable.fromUserId, user.id),
        eq(friendRequestsTable.toUserId, user.id)
      ))
      .leftJoin(postsTable, eq(postsTable.authorId, user.id))
      .where(eq(usersTable.id, user.id));

    res.json({
      ...user,
      friendCount: stats?.friendCount ?? 0,
      postCount: stats?.postCount ?? 0,
      friendshipStatus: null,
      createdAt: user.createdAt.toISOString(),
    });
  } catch (err) { next(err); }
});

router.patch("/users/me", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const { displayName, bio, avatarUrl, coverUrl, location, website, phone, address, instagram, tiktok, facebook, twitter, youtube, isOnboarded } = req.body;
    const updates: Record<string, unknown> = {};
    if (displayName !== undefined) updates.displayName = displayName;
    if (bio !== undefined) updates.bio = bio;
    if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;
    if (coverUrl !== undefined) updates.coverUrl = coverUrl;
    if (location !== undefined) updates.location = location;
    if (website !== undefined) updates.website = website;
    if (phone !== undefined) updates.phone = phone;
    if (address !== undefined) updates.address = address;
    if (instagram !== undefined) updates.instagram = instagram;
    if (tiktok !== undefined) updates.tiktok = tiktok;
    if (facebook !== undefined) updates.facebook = facebook;
    if (twitter !== undefined) updates.twitter = twitter;
    if (youtube !== undefined) updates.youtube = youtube;
    if (isOnboarded !== undefined) updates.isOnboarded = !!isOnboarded;

    const [updated] = await db.update(usersTable)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(usersTable.id, user.id))
      .returning();

    res.json({ ...updated, friendCount: 0, postCount: 0, friendshipStatus: null, createdAt: updated.createdAt.toISOString() });
  } catch (err) { next(err); }
});

router.get("/users/me/stats", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const [result] = await db.select({
      postCount: sql<number>`count(distinct ${postsTable.id})::int`,
      friendCount: sql<number>`count(distinct case when ${friendRequestsTable.status} = 'accepted' then ${friendRequestsTable.id} end)::int`,
      likeCount: sql<number>`count(distinct ${postLikesTable.id})::int`,
    })
      .from(usersTable)
      .leftJoin(postsTable, eq(postsTable.authorId, user.id))
      .leftJoin(friendRequestsTable, or(
        eq(friendRequestsTable.fromUserId, user.id),
        eq(friendRequestsTable.toUserId, user.id)
      ))
      .leftJoin(postLikesTable, eq(postLikesTable.userId, user.id))
      .where(eq(usersTable.id, user.id));

    res.json({
      postCount: result?.postCount ?? 0,
      friendCount: result?.friendCount ?? 0,
      likeCount: result?.likeCount ?? 0,
    });
  } catch (err) { next(err); }
});

router.get("/users/search", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const q = String(req.query.q || "");
    if (!q.trim()) { res.json([]); return; }

    const results = await db.select().from(usersTable)
      .where(or(
        ilike(usersTable.displayName, `%${q}%`),
        ilike(usersTable.username, `%${q}%`)
      ))
      .limit(20);

    const friendStatuses = await db.select().from(friendRequestsTable)
      .where(or(
        eq(friendRequestsTable.fromUserId, user.id),
        eq(friendRequestsTable.toUserId, user.id)
      ));

    const friendMap = new Map<number, string>();
    for (const fr of friendStatuses) {
      const otherId = fr.fromUserId === user.id ? fr.toUserId : fr.fromUserId;
      if (fr.status === "accepted") friendMap.set(otherId, "friends");
      else if (fr.fromUserId === user.id) friendMap.set(otherId, "pending_sent");
      else friendMap.set(otherId, "pending_received");
    }

    res.json(results.map(u => ({
      id: u.id, clerkId: u.clerkId, displayName: u.displayName,
      username: u.username, avatarUrl: u.avatarUrl,
      friendshipStatus: u.id === user.id ? null : (friendMap.get(u.id) ?? "none"),
    })));
  } catch (err) { next(err); }
});

router.get("/users/:userId", requireAuth, async (req, res, next) => {
  try {
    const meUser = await getOrCreateUser(req);
    if (!meUser) { res.status(401).json({ error: "Unauthorized" }); return; }

    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!target) { res.status(404).json({ error: "User not found" }); return; }

    const [stats] = await db.select({
      friendCount: sql<number>`count(distinct case when ${friendRequestsTable.status} = 'accepted' then ${friendRequestsTable.id} end)::int`,
      postCount: sql<number>`count(distinct ${postsTable.id})::int`,
    })
      .from(usersTable)
      .leftJoin(friendRequestsTable, or(
        eq(friendRequestsTable.fromUserId, target.id),
        eq(friendRequestsTable.toUserId, target.id)
      ))
      .leftJoin(postsTable, eq(postsTable.authorId, target.id))
      .where(eq(usersTable.id, target.id));

    const [fr] = await db.select().from(friendRequestsTable).where(
      or(
        sql`(${friendRequestsTable.fromUserId} = ${meUser.id} AND ${friendRequestsTable.toUserId} = ${target.id})`,
        sql`(${friendRequestsTable.fromUserId} = ${target.id} AND ${friendRequestsTable.toUserId} = ${meUser.id})`
      )
    ).limit(1);

    let friendshipStatus = "none";
    if (fr) {
      if (fr.status === "accepted") friendshipStatus = "friends";
      else if (fr.fromUserId === meUser.id) friendshipStatus = "pending_sent";
      else friendshipStatus = "pending_received";
    }
    if (target.id === meUser.id) friendshipStatus = "self";

    res.json({
      ...target,
      friendCount: stats?.friendCount ?? 0,
      postCount: stats?.postCount ?? 0,
      friendshipStatus,
      friendRequestId: fr?.id ?? null,
      createdAt: target.createdAt.toISOString(),
    });
  } catch (err) { next(err); }
});

export default router;
