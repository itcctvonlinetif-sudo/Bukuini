import { Router, type IRouter } from "express";
import { eq, or, and, desc, sql, inArray, isNull, isNotNull } from "drizzle-orm";
import { db, usersTable, conversationsTable, messagesTable, groupsTable, groupMembersTable } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { getOrCreateUser } from "../lib/getOrCreateUser";

const router: IRouter = Router();

function userSummary(u: typeof usersTable.$inferSelect) {
  return { id: u.id, clerkId: u.clerkId, displayName: u.displayName, username: u.username, avatarUrl: u.avatarUrl, friendshipStatus: null };
}

function groupSummary(g: typeof groupsTable.$inferSelect) {
  return { id: g.id, name: g.name, avatarUrl: g.avatarUrl ?? null };
}

router.get("/conversations", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  // DM conversations
  const dmConvos = await db.select().from(conversationsTable)
    .where(and(
      isNull(conversationsTable.groupId),
      or(eq(conversationsTable.user1Id, user.id), eq(conversationsTable.user2Id, user.id))
    ))
    .orderBy(desc(conversationsTable.lastMessageAt));

  // Group conversations the user is a member of
  const myMemberships = await db.select().from(groupMembersTable).where(eq(groupMembersTable.userId, user.id));
  const myGroupIds = myMemberships.map(m => m.groupId);

  let groupConvos: typeof dmConvos = [];
  if (user.isAdmin) {
    // Admin sees all group conversations
    groupConvos = await db.select().from(conversationsTable)
      .where(isNotNull(conversationsTable.groupId))
      .orderBy(desc(conversationsTable.lastMessageAt));
  } else if (myGroupIds.length > 0) {
    groupConvos = await db.select().from(conversationsTable)
      .where(and(isNotNull(conversationsTable.groupId), inArray(conversationsTable.groupId, myGroupIds)))
      .orderBy(desc(conversationsTable.lastMessageAt));
  }

  // Fetch other users for DMs
  const otherUserIds = dmConvos.map(c => c.user1Id === user.id ? c.user2Id : c.user1Id).filter(Boolean) as number[];
  const otherUsers = otherUserIds.length > 0
    ? await db.select().from(usersTable).where(inArray(usersTable.id, otherUserIds))
    : [];
  const userMap = new Map(otherUsers.map(u => [u.id, u]));

  // Fetch groups for group convos
  const groupIds = groupConvos.map(c => c.groupId).filter(Boolean) as number[];
  const groups = groupIds.length > 0
    ? await db.select().from(groupsTable).where(inArray(groupsTable.id, groupIds))
    : [];
  const groupMap = new Map(groups.map(g => [g.id, g]));

  const allConvos = [...dmConvos, ...groupConvos].sort((a, b) => {
    const ta = a.lastMessageAt?.getTime() ?? a.createdAt.getTime();
    const tb = b.lastMessageAt?.getTime() ?? b.createdAt.getTime();
    return tb - ta;
  });

  const unreadCounts = await Promise.all(allConvos.map(async c => {
    const [result] = await db.select({ count: sql<number>`count(*)::int` })
      .from(messagesTable)
      .where(and(
        eq(messagesTable.conversationId, c.id),
        eq(messagesTable.isRead, false),
        sql`${messagesTable.senderId} != ${user.id}`
      ));
    return result?.count ?? 0;
  }));

  res.json(allConvos.map((c, i) => {
    if (c.groupId) {
      const grp = groupMap.get(c.groupId);
      return {
        id: c.id,
        isGroupChat: true,
        groupId: c.groupId,
        groupName: grp?.name ?? null,
        groupAvatarUrl: grp?.avatarUrl ?? null,
        otherUser: null,
        lastMessage: c.lastMessage,
        lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
        unreadCount: unreadCounts[i],
        createdAt: c.createdAt.toISOString(),
      };
    }
    const otherId = c.user1Id === user.id ? c.user2Id : c.user1Id;
    const otherUser = otherId ? userMap.get(otherId) : undefined;
    return {
      id: c.id,
      isGroupChat: false,
      groupId: null,
      groupName: null,
      groupAvatarUrl: null,
      otherUser: otherUser ? userSummary(otherUser) : null,
      lastMessage: c.lastMessage,
      lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
      unreadCount: unreadCounts[i],
      createdAt: c.createdAt.toISOString(),
    };
  }));
});

router.post("/conversations", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { otherUserId } = req.body;
  if (!otherUserId) { res.status(400).json({ error: "otherUserId required" }); return; }

  const existing = await db.select().from(conversationsTable).where(
    and(
      isNull(conversationsTable.groupId),
      or(
        and(eq(conversationsTable.user1Id, user.id), eq(conversationsTable.user2Id, otherUserId)),
        and(eq(conversationsTable.user1Id, otherUserId), eq(conversationsTable.user2Id, user.id))
      )
    )
  ).limit(1);

  let convo = existing[0];
  if (!convo) {
    [convo] = await db.insert(conversationsTable).values({
      user1Id: user.id, user2Id: otherUserId,
    }).returning();
  }

  const [otherUser] = await db.select().from(usersTable).where(eq(usersTable.id, otherUserId)).limit(1);
  res.json({
    id: convo.id,
    isGroupChat: false,
    groupId: null,
    groupName: null,
    groupAvatarUrl: null,
    otherUser: otherUser ? userSummary(otherUser) : null,
    lastMessage: convo.lastMessage,
    lastMessageAt: convo.lastMessageAt?.toISOString() ?? null,
    unreadCount: 0,
    createdAt: convo.createdAt.toISOString(),
  });
});

router.get("/conversations/:conversationId/messages", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const conversationId = parseInt(req.params.conversationId);
  const [convo] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, conversationId)).limit(1);
  if (!convo) { res.status(404).json({ error: "Conversation not found" }); return; }

  // Access check
  if (convo.groupId) {
    if (!user.isAdmin) {
      const [membership] = await db.select().from(groupMembersTable)
        .where(and(eq(groupMembersTable.groupId, convo.groupId), eq(groupMembersTable.userId, user.id))).limit(1);
      if (!membership) { res.status(403).json({ error: "Access denied" }); return; }
    }
  } else {
    if (convo.user1Id !== user.id && convo.user2Id !== user.id) {
      res.status(403).json({ error: "Access denied" }); return;
    }
  }

  const messages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, conversationId))
    .orderBy(desc(messagesTable.createdAt))
    .limit(50);

  // Mark messages as read (only for DMs or group members, not admin observers)
  const shouldMarkRead = convo.groupId
    ? (await db.select().from(groupMembersTable)
        .where(and(eq(groupMembersTable.groupId, convo.groupId!), eq(groupMembersTable.userId, user.id))).limit(1)).length > 0
    : true;

  if (shouldMarkRead) {
    await db.update(messagesTable)
      .set({ isRead: true })
      .where(and(
        eq(messagesTable.conversationId, conversationId),
        eq(messagesTable.isRead, false),
        sql`${messagesTable.senderId} != ${user.id}`
      ));
  }

  const senderIds = [...new Set(messages.map(m => m.senderId))];
  const senders = senderIds.length > 0
    ? await db.select().from(usersTable).where(inArray(usersTable.id, senderIds))
    : [];
  const senderMap = new Map(senders.map(s => [s.id, s]));

  const result = messages.reverse().map(m => ({
    ...m,
    sender: senderMap.has(m.senderId) ? userSummary(senderMap.get(m.senderId)!) : null,
    createdAt: m.createdAt.toISOString(),
  }));

  res.json({ messages: result, nextCursor: null });
});

router.post("/conversations/:conversationId/messages", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const conversationId = parseInt(req.params.conversationId);
  const [convo] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, conversationId)).limit(1);
  if (!convo) { res.status(404).json({ error: "Conversation not found" }); return; }

  // Access check — admin can read but not send in group chats they don't belong to
  if (convo.groupId) {
    const [membership] = await db.select().from(groupMembersTable)
      .where(and(eq(groupMembersTable.groupId, convo.groupId), eq(groupMembersTable.userId, user.id))).limit(1);
    if (!membership && !user.isAdmin) { res.status(403).json({ error: "Access denied" }); return; }
  } else {
    if (convo.user1Id !== user.id && convo.user2Id !== user.id) {
      res.status(403).json({ error: "Access denied" }); return;
    }
  }

  const { content, imageUrl } = req.body;
  if (!content?.trim() && !imageUrl) { res.status(400).json({ error: "Content or image required" }); return; }

  const [message] = await db.insert(messagesTable).values({
    conversationId, senderId: user.id, content: content?.trim() || "", imageUrl: imageUrl || null,
  }).returning();

  await db.update(conversationsTable).set({
    lastMessage: content?.trim() || "📷 Foto",
    lastMessageAt: new Date(),
  }).where(eq(conversationsTable.id, conversationId));

  const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, user.id)).limit(1);
  res.status(201).json({
    ...message,
    sender: userSummary(sender),
    createdAt: message.createdAt.toISOString(),
  });
});

export default router;
