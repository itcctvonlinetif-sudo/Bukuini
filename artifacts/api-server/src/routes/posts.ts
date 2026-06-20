import { Router, type IRouter } from "express";
import { eq, desc, and, or, inArray, notInArray } from "drizzle-orm";
import { db, usersTable, postsTable, postLikesTable, commentsTable, friendRequestsTable, notificationsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { getOrCreateUser } from "../lib/getOrCreateUser";

const router: IRouter = Router();

function userSummary(u: typeof usersTable.$inferSelect) {
  return { id: u.id, clerkId: u.clerkId, displayName: u.displayName, username: u.username, avatarUrl: u.avatarUrl };
}

async function enrichPosts(posts: (typeof postsTable.$inferSelect)[], myId: number) {
  if (posts.length === 0) return [];

  const authorIds = [...new Set(posts.map(p => p.authorId))];
  const authors = await db.select().from(usersTable).where(inArray(usersTable.id, authorIds));
  const authorMap = new Map(authors.map(a => [a.id, a]));

  const postIds = posts.map(p => p.id);
  const myLikes = await db.select().from(postLikesTable)
    .where(and(eq(postLikesTable.userId, myId), inArray(postLikesTable.postId, postIds)));
  const likedSet = new Set(myLikes.map(l => l.postId));

  return posts.map(p => ({
    ...p,
    author: authorMap.has(p.authorId) ? { ...userSummary(authorMap.get(p.authorId)!), friendshipStatus: null } : null,
    isLiked: likedSet.has(p.id),
    createdAt: p.createdAt.toISOString(),
  }));
}

router.get("/posts/feed", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  let posts;
  if (user.isAdmin) {
    posts = await db.select().from(postsTable)
      .orderBy(desc(postsTable.createdAt))
      .limit(50);
  } else {
    const frs = await db.select().from(friendRequestsTable)
      .where(and(
        or(eq(friendRequestsTable.fromUserId, user.id), eq(friendRequestsTable.toUserId, user.id)),
        eq(friendRequestsTable.status, "accepted")
      ));

    const friendIds = frs.map(fr => fr.fromUserId === user.id ? fr.toUserId : fr.fromUserId);
    const feedAuthorIds = [user.id, ...friendIds];

    posts = await db.select().from(postsTable)
      .where(inArray(postsTable.authorId, feedAuthorIds))
      .orderBy(desc(postsTable.createdAt))
      .limit(20);
  }

  const enriched = await enrichPosts(posts, user.id);
  res.json({ posts: enriched, nextCursor: null });
});

router.post("/posts", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { content, imageUrl } = req.body;
  if (!content?.trim()) { res.status(400).json({ error: "Content required" }); return; }

  const [post] = await db.insert(postsTable).values({
    authorId: user.id, content, imageUrl: imageUrl ?? null,
  }).returning();

  const [author] = await db.select().from(usersTable).where(eq(usersTable.id, user.id)).limit(1);

  res.status(201).json({
    ...post,
    author: { ...userSummary(author), friendshipStatus: null },
    isLiked: false,
    createdAt: post.createdAt.toISOString(),
  });
});

router.get("/posts/:postId", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const postId = parseInt(req.params.postId);
  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, postId)).limit(1);
  if (!post) { res.status(404).json({ error: "Post not found" }); return; }

  const [enriched] = await enrichPosts([post], user.id);
  res.json(enriched);
});

router.patch("/posts/:postId", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const postId = parseInt(req.params.postId);
  const { content } = req.body;
  if (!content?.trim()) { res.status(400).json({ error: "Content required" }); return; }

  const [existing] = await db.select().from(postsTable).where(and(eq(postsTable.id, postId), eq(postsTable.authorId, user.id))).limit(1);
  if (!existing) { res.status(404).json({ error: "Post not found or not yours" }); return; }

  const [updated] = await db.update(postsTable).set({ content: content.trim() }).where(eq(postsTable.id, postId)).returning();
  const [enriched] = await enrichPosts([updated], user.id);
  res.json(enriched);
});

router.delete("/posts/:postId", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const postId = parseInt(req.params.postId);
  const whereClause = user.isAdmin
    ? eq(postsTable.id, postId)
    : and(eq(postsTable.id, postId), eq(postsTable.authorId, user.id));
  const [existing] = await db.select().from(postsTable).where(whereClause).limit(1);
  if (!existing) { res.status(404).json({ error: "Post not found or not yours" }); return; }

  await db.delete(notificationsTable).where(eq(notificationsTable.postId, postId));
  await db.delete(commentsTable).where(eq(commentsTable.postId, postId));
  await db.delete(postLikesTable).where(eq(postLikesTable.postId, postId));
  await db.delete(postsTable).where(eq(postsTable.id, postId));
  res.status(204).send();
});

router.post("/posts/:postId/like", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const postId = parseInt(req.params.postId);
  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, postId)).limit(1);
  if (!post) { res.status(404).json({ error: "Post not found" }); return; }

  const [existingLike] = await db.select().from(postLikesTable)
    .where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, user.id))).limit(1);

  if (existingLike) {
    await db.delete(postLikesTable).where(eq(postLikesTable.id, existingLike.id));
    await db.update(postsTable).set({ likeCount: Math.max(0, post.likeCount - 1) }).where(eq(postsTable.id, postId));
    res.json({ liked: false, likeCount: Math.max(0, post.likeCount - 1) });
  } else {
    await db.insert(postLikesTable).values({ postId, userId: user.id });
    await db.update(postsTable).set({ likeCount: post.likeCount + 1 }).where(eq(postsTable.id, postId));
    if (post.authorId !== user.id) {
      await db.insert(notificationsTable).values({ userId: post.authorId, type: "post_like", actorId: user.id, postId });
    }
    res.json({ liked: true, likeCount: post.likeCount + 1 });
  }
});

router.get("/posts/:postId/comments", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const postId = parseInt(req.params.postId);
  const comments = await db.select().from(commentsTable).where(eq(commentsTable.postId, postId)).orderBy(commentsTable.createdAt);

  const authorIds = [...new Set(comments.map(c => c.authorId))];
  const authors = authorIds.length > 0
    ? await db.select().from(usersTable).where(inArray(usersTable.id, authorIds))
    : [];
  const authorMap = new Map(authors.map(a => [a.id, a]));

  res.json(comments.map(c => ({
    ...c,
    author: authorMap.has(c.authorId) ? { ...userSummary(authorMap.get(c.authorId)!), friendshipStatus: null } : null,
    createdAt: c.createdAt.toISOString(),
  })));
});

router.post("/posts/:postId/comments", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const postId = parseInt(req.params.postId);
  const { content } = req.body;
  if (!content?.trim()) { res.status(400).json({ error: "Content required" }); return; }

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, postId)).limit(1);
  if (!post) { res.status(404).json({ error: "Post not found" }); return; }

  const [comment] = await db.insert(commentsTable).values({ postId, authorId: user.id, content }).returning();
  await db.update(postsTable).set({ commentCount: post.commentCount + 1 }).where(eq(postsTable.id, postId));

  if (post.authorId !== user.id) {
    await db.insert(notificationsTable).values({ userId: post.authorId, type: "post_comment", actorId: user.id, postId });
  }

  const [author] = await db.select().from(usersTable).where(eq(usersTable.id, user.id)).limit(1);
  res.status(201).json({
    ...comment,
    author: { ...userSummary(author), friendshipStatus: null },
    createdAt: comment.createdAt.toISOString(),
  });
});

router.get("/users/:userId/posts", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const userId = parseInt(req.params.userId);
  const posts = await db.select().from(postsTable)
    .where(eq(postsTable.authorId, userId))
    .orderBy(desc(postsTable.createdAt))
    .limit(20);

  const enriched = await enrichPosts(posts, user.id);
  res.json({ posts: enriched, nextCursor: null });
});

export default router;
