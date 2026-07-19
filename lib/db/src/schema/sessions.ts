import { pgTable, text, serial, integer, numeric, date, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const sessionsTable = pgTable("activity_sessions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().default("__legacy__"),
  activityId: integer("activity_id").notNull(),
  value: numeric("value", { precision: 10, scale: 2 }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  notes: text("notes"),
  xpEarned: integer("xp_earned").notNull().default(0),
  date: date("date", { mode: "string" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertSessionSchema = createInsertSchema(sessionsTable).omit({
  id: true,
  userId: true,
  xpEarned: true,
  createdAt: true,
});
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessionsTable.$inferSelect;
