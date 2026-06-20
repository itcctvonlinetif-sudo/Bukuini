import { pgTable, serial, integer, text, timestamp, boolean, index } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { createInsertSchema } from "drizzle-zod";
import { usersTable } from "./users";

export const notificationsTable = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  type: text("type").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  actorId: integer("actor_id").references(() => usersTable.id),
  postId: integer("post_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("notif_user_idx").on(t.userId),
  index("notif_created_idx").on(t.createdAt),
]);

export const insertNotificationSchema = createInsertSchema(notificationsTable).omit({
  id: true,
  isRead: true,
  createdAt: true,
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notificationsTable.$inferSelect;
