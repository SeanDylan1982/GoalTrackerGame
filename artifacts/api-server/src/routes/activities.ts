import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, activitiesTable, sessionsTable } from "@workspace/db";
import {
  CreateActivityBody,
  UpdateActivityBody,
  GetActivityParams,
  UpdateActivityParams,
  DeleteActivityParams,
  GetActivityStatsParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/activities", async (_req, res): Promise<void> => {
  const activities = await db
    .select()
    .from(activitiesTable)
    .orderBy(activitiesTable.createdAt);
  res.json(activities);
});

router.post("/activities", async (req, res): Promise<void> => {
  const parsed = CreateActivityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [activity] = await db
    .insert(activitiesTable)
    .values(parsed.data)
    .returning();
  res.status(201).json(activity);
});

router.get("/activities/:id", async (req, res): Promise<void> => {
  const params = GetActivityParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [activity] = await db
    .select()
    .from(activitiesTable)
    .where(eq(activitiesTable.id, params.data.id));
  if (!activity) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }
  res.json(activity);
});

router.patch("/activities/:id", async (req, res): Promise<void> => {
  const params = UpdateActivityParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateActivityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [activity] = await db
    .update(activitiesTable)
    .set(parsed.data)
    .where(eq(activitiesTable.id, params.data.id))
    .returning();
  if (!activity) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }
  res.json(activity);
});

router.delete("/activities/:id", async (req, res): Promise<void> => {
  const params = DeleteActivityParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  // Delete related sessions first
  await db
    .delete(sessionsTable)
    .where(eq(sessionsTable.activityId, params.data.id));
  const [deleted] = await db
    .delete(activitiesTable)
    .where(eq(activitiesTable.id, params.data.id))
    .returning();
  if (!deleted) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }
  res.sendStatus(204);
});

router.get("/activities/:id/stats", async (req, res): Promise<void> => {
  const params = GetActivityStatsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { id } = params.data;

  const [activity] = await db
    .select()
    .from(activitiesTable)
    .where(eq(activitiesTable.id, id));
  if (!activity) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }

  const sessionRows = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.activityId, id))
    .orderBy(sessionsTable.date);

  const totalSessions = sessionRows.length;
  const totalValue = sessionRows.reduce((sum, s) => sum + parseFloat(s.value), 0);
  const totalXpEarned = sessionRows.reduce((sum, s) => sum + s.xpEarned, 0);
  const averageValue = totalSessions > 0 ? totalValue / totalSessions : 0;

  // Personal bests
  let personalBestValue: number | null = null;
  let personalBestDuration: number | null = null;
  let personalBestXp: number | null = null;
  for (const s of sessionRows) {
    const v = parseFloat(s.value);
    if (personalBestValue === null || v > personalBestValue) personalBestValue = v;
    if (personalBestDuration === null || s.durationMinutes > personalBestDuration) personalBestDuration = s.durationMinutes;
    if (personalBestXp === null || s.xpEarned > personalBestXp) personalBestXp = s.xpEarned;
  }

  // Compute streaks from all session dates
  const dates = sessionRows.map((s) => s.date).sort();
  let currentStreak = 0;
  let longestStreak = 0;
  let streak = 0;
  const uniqueDates = [...new Set(dates)];
  for (let i = 0; i < uniqueDates.length; i++) {
    if (i === 0) {
      streak = 1;
    } else {
      const prev = new Date(uniqueDates[i - 1]);
      const curr = new Date(uniqueDates[i]);
      const diff = Math.round(
        (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)
      );
      streak = diff === 1 ? streak + 1 : 1;
    }
    longestStreak = Math.max(longestStreak, streak);
  }

  if (uniqueDates.length > 0) {
    const lastDate = new Date(uniqueDates[uniqueDates.length - 1]);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round(
      (today.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    currentStreak = diffDays <= 1 ? streak : 0;
  }

  // Heatmap: aggregate by date for the past 365 days
  const yearAgo = new Date();
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const yearAgoStr = yearAgo.toISOString().split("T")[0];

  const heatmapMap = new Map<string, { count: number; xp: number }>();
  for (const s of sessionRows) {
    if (s.date < yearAgoStr) continue;
    const existing = heatmapMap.get(s.date) ?? { count: 0, xp: 0 };
    heatmapMap.set(s.date, { count: existing.count + 1, xp: existing.xp + s.xpEarned });
  }
  const heatmap = Array.from(heatmapMap.entries())
    .map(([date, { count, xp }]) => ({ date, count, xp }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Recent 20 sessions (enriched)
  const recentSessions = sessionRows
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 20)
    .map((s) => ({
      ...s,
      activityName: activity.name,
      activityIcon: activity.icon,
      activityColor: activity.color,
      activityUnit: activity.unit,
      value: parseFloat(s.value),
    }));

  res.json({
    activityId: id,
    totalSessions,
    totalValue,
    totalXpEarned,
    currentStreak,
    longestStreak,
    averageValue,
    recentSessions,
    heatmap,
    personalBestValue,
    personalBestDuration,
    personalBestXp,
  });
});

export default router;
