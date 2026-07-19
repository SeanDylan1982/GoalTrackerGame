import { pgTable, text, serial, integer, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const activitiesTable = pgTable("activities", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().default("__legacy__"),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("🎯"),
  unit: text("unit").notNull().default("sessions"),
  color: text("color").notNull().default("#6366f1"),
  totalSessions: integer("total_sessions").notNull().default(0),
  totalXpEarned: integer("total_xp_earned").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertActivitySchema = createInsertSchema(activitiesTable).omit({
  id: true,
  userId: true,
  totalSessions: true,
  totalXpEarned: true,
  createdAt: true,
});
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type Activity = typeof activitiesTable.$inferSelect;
