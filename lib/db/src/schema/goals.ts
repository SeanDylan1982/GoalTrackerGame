import { pgTable, text, serial, integer, timestamp, varchar } from "drizzle-orm/pg-core";

export const goalsTable = pgTable("goals", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().default("__legacy__"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull(),
  targetType: text("target_type").notNull(), // 'streak_days' | 'total_sessions' | 'total_xp'
  targetValue: integer("target_value").notNull(),
  period: text("period").notNull(), // 'weekly' | 'monthly' | 'all_time'
  status: text("status").notNull().default("active"), // 'active' | 'completed'
  adoptedAt: timestamp("adopted_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Goal = typeof goalsTable.$inferSelect;
