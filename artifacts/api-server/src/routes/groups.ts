import { Router, type IRouter } from "express";
import { eq, desc, and, inArray } from "drizzle-orm";
import { db, usersTable, groupsTable, groupMembersTable, conversationsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { getOrCreateUser } from "../lib/getOrCreateUser";

const router: IRouter = Router();

async function requireAdmin(req: any, res: any): Promise<boolean> {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return false; }
  if (!user.isAdmin) { res.status(403).json({ error: "Admin access required" }); return false; }
  return true;
}

function userSummary(u: typeof usersTable.$inferSelect) {
  return { id: u.id, displayName: u.displayName, username: u.username, avatarUrl: u.avatarUrl };
}

router.get("/users/me/groups", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }

  const myMemberships = await db.select().from(groupMembersTable).where(eq(groupMembersTable.userId, user.id));
  const groupIds = myMemberships.map(m => m.groupId);
  if (groupIds.length === 0) { res.json([]); return; }

  const groups = await db.select().from(groupsTable).where(inArray(groupsTable.id, groupIds));
  const allMemberships = await db.select().from(groupMembersTable).where(inArray(groupMembersTable.groupId, groupIds));
  const allUserIds = [...new Set(allMemberships.map(m => m.userId))];
  const allUsers = allUserIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, allUserIds)) : [];
  const userMap = new Map(allUsers.map(u => [u.id, u]));

  res.json(groups.map(g => ({
    id: g.id,
    name: g.name,
    avatarUrl: g.avatarUrl ?? null,
    createdAt: g.createdAt.toISOString(),
    myTitle: myMemberships.find(m => m.groupId === g.id)?.title ?? null,
    members: allMemberships
      .filter(m => m.groupId === g.id)
      .map(m => ({
        id: m.id,
        userId: m.userId,
        title: m.title,
        user: userMap.has(m.userId) ? userSummary(userMap.get(m.userId)!) : null,
      })),
  })));
});

router.get("/groups/all", requireAuth, async (req, res) => {
  const user = await getOrCreateUser(req);
  if (!user) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!user.isAdmin) { res.status(403).json({ error: "Admin only" }); return; }

  const groups = await db.select().from(groupsTable).orderBy(desc(groupsTable.createdAt));
  const memberships = await db.select().from(groupMembersTable);
  const allUserIds = [...new Set(memberships.map(m => m.userId))];
  const allUsers = allUserIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, allUserIds)) : [];
  const userMap = new Map(allUsers.map(u => [u.id, u]));

  res.json(groups.map(g => ({
    id: g.id,
    name: g.name,
    avatarUrl: g.avatarUrl ?? null,
    createdAt: g.createdAt.toISOString(),
    myTitle: null,
    members: memberships.filter(m => m.groupId === g.id).map(m => ({
      id: m.id,
      userId: m.userId,
      title: m.title,
      user: userMap.has(m.userId) ? userSummary(userMap.get(m.userId)!) : null,
    })),
  })));
});

router.get("/admin/groups", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const groups = await db.select().from(groupsTable).orderBy(desc(groupsTable.createdAt));
  const memberships = await db.select().from(groupMembersTable);
  const allUserIds = [...new Set(memberships.map(m => m.userId))];
  const allUsers = allUserIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, allUserIds)) : [];
  const userMap = new Map(allUsers.map(u => [u.id, u]));

  res.json(groups.map(g => ({
    id: g.id,
    name: g.name,
    avatarUrl: g.avatarUrl ?? null,
    createdAt: g.createdAt.toISOString(),
    members: memberships.filter(m => m.groupId === g.id).map(m => ({
      id: m.id,
      userId: m.userId,
      title: m.title,
      user: userMap.has(m.userId) ? userSummary(userMap.get(m.userId)!) : null,
    })),
  })));
});

router.post("/admin/groups", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const { name, avatarUrl } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "Group name required" }); return; }

  const [group] = await db.insert(groupsTable).values({ name: name.trim(), avatarUrl: avatarUrl ?? null }).returning();

  // Auto-create group conversation
  await db.insert(conversationsTable).values({ groupId: group.id }).returning();

  res.status(201).json({ id: group.id, name: group.name, avatarUrl: group.avatarUrl ?? null, createdAt: group.createdAt.toISOString(), members: [] });
});

router.patch("/admin/groups/:groupId", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const groupId = parseInt(req.params.groupId);
  if (isNaN(groupId)) { res.status(400).json({ error: "Invalid group ID" }); return; }

  const { name, avatarUrl } = req.body;
  const updates: Record<string, any> = {};
  if (name?.trim()) updates.name = name.trim();
  if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl || null;

  const [updated] = await db.update(groupsTable).set(updates).where(eq(groupsTable.id, groupId)).returning();
  res.json({ id: updated.id, name: updated.name, avatarUrl: updated.avatarUrl ?? null, createdAt: updated.createdAt.toISOString() });
});

router.delete("/admin/groups/:groupId", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const groupId = parseInt(req.params.groupId);
  if (isNaN(groupId)) { res.status(400).json({ error: "Invalid group ID" }); return; }

  await db.delete(groupsTable).where(eq(groupsTable.id, groupId));
  res.status(204).send();
});

router.post("/admin/groups/:groupId/members", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const groupId = parseInt(req.params.groupId);
  if (isNaN(groupId)) { res.status(400).json({ error: "Invalid group ID" }); return; }

  const { userId, title } = req.body;
  if (!userId) { res.status(400).json({ error: "userId required" }); return; }

  const [existing] = await db.select().from(groupMembersTable)
    .where(and(eq(groupMembersTable.groupId, groupId), eq(groupMembersTable.userId, userId))).limit(1);
  if (existing) { res.status(409).json({ error: "User already in group" }); return; }

  const [member] = await db.insert(groupMembersTable)
    .values({ groupId, userId, title: title?.trim() || null })
    .returning();
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  res.status(201).json({ id: member.id, userId: member.userId, title: member.title, user: user ? userSummary(user) : null });
});

router.patch("/admin/groups/:groupId/members/:memberId", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const memberId = parseInt(req.params.memberId);
  if (isNaN(memberId)) { res.status(400).json({ error: "Invalid member ID" }); return; }

  const { title } = req.body;
  const [updated] = await db.update(groupMembersTable)
    .set({ title: title?.trim() || null })
    .where(eq(groupMembersTable.id, memberId))
    .returning();

  res.json({ id: updated.id, userId: updated.userId, title: updated.title });
});

router.delete("/admin/groups/:groupId/members/:memberId", requireAuth, async (req, res) => {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const memberId = parseInt(req.params.memberId);
  if (isNaN(memberId)) { res.status(400).json({ error: "Invalid member ID" }); return; }

  await db.delete(groupMembersTable).where(eq(groupMembersTable.id, memberId));
  res.status(204).send();
});

export default router;
