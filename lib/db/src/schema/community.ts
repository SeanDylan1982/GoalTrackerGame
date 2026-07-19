import {
  pgTable, serial, text, integer, boolean, timestamp, varchar,
} from "drizzle-orm/pg-core";

/** Friendships between users (request / accepted / declined). */
export const friendshipsTable = pgTable("friendships", {
  id: serial("id").primaryKey(),
  requesterId: varchar("requester_id").notNull(),
  receiverId: varchar("receiver_id").notNull(),
  status: text("status").notNull().default("pending"), // 'pending' | 'accepted' | 'declined'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Posts on the social feed (auto-published sessions/achievements/goals, or manual posts). */
export const feedPostsTable = pgTable("feed_posts", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  type: text("type").notNull().default("post"), // 'session' | 'achievement' | 'goal' | 'post'
  content: text("content").notNull(),
  entityId: integer("entity_id"),      // optional: linked session/achievement/goal id
  entityData: text("entity_data"),     // JSON snapshot of the entity at post time
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Emoji reactions on feed posts (one per user per post). */
export const feedReactionsTable = pgTable("feed_reactions", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  userId: varchar("user_id").notNull(),
  reaction: text("reaction").notNull().default("👍"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Community notice boards. */
export const noticeBoardsTable = pgTable("notice_boards", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("📋"),
  createdBy: varchar("created_by").notNull(),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Board memberships (join status + role). */
export const boardMembershipsTable = pgTable("board_memberships", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").notNull(),
  userId: varchar("user_id").notNull(),
  role: text("role").notNull().default("member"), // 'admin' | 'member'
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Posts within a notice board. */
export const boardPostsTable = pgTable("board_posts", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").notNull(),
  userId: varchar("user_id").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Direct messages between two users. */
export const directMessagesTable = pgTable("direct_messages", {
  id: serial("id").primaryKey(),
  senderId: varchar("sender_id").notNull(),
  receiverId: varchar("receiver_id").notNull(),
  content: text("content").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Friendship = typeof friendshipsTable.$inferSelect;
export type FeedPost = typeof feedPostsTable.$inferSelect;
export type FeedReaction = typeof feedReactionsTable.$inferSelect;
export type NoticeBoard = typeof noticeBoardsTable.$inferSelect;
export type BoardMembership = typeof boardMembershipsTable.$inferSelect;
export type BoardPost = typeof boardPostsTable.$inferSelect;
export type DirectMessage = typeof directMessagesTable.$inferSelect;
