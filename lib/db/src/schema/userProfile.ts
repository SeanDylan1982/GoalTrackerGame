import { pgTable, text, serial, integer, date, timestamp, varchar } from "drizzle-orm/pg-core";

export const userProfileTable = pgTable("user_profile", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().default("__legacy__"),
  displayName: text("display_name").notNull().default("Player One"),
  totalXp: integer("total_xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  totalSessions: integer("total_sessions").notNull().default(0),
  lastSessionDate: date("last_session_date", { mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type UserProfile = typeof userProfileTable.$inferSelect;
