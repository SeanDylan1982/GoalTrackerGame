import { Router, type IRouter } from "express";
import { eq, sql, and } from "drizzle-orm";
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

function requireAuth(req: any, res: any): boolean {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

router.get("/activities", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const activities = await db
    .select()
    .from(activitiesTable)
    .where(eq(activitiesTable.userId, req.user!.id))
    .orderBy(activitiesTable.createdAt);
  res.json(activities);
});

router.post("/activities", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const parsed = CreateActivityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [activity] = await db
    .insert(activitiesTable)
    .values({ ...parsed.data, userId: req.user!.id })
    .returning();
  res.status(201).json(activity);
});

router.get("/activities/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const params = GetActivityParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [activity] = await db
    .select()
    .from(activitiesTable)
    .where(and(eq(activitiesTable.id, params.data.id), eq(activitiesTable.userId, req.user!.id)));
  if (!activity) { res.status(404).json({ error: "Activity not found" }); return; }
  res.json(activity);
});

router.patch("/activities/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const params = UpdateActivityParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = UpdateActivityBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [activity] = await db
    .update(activitiesTable)
    .set(parsed.data)
    .where(and(eq(activitiesTable.id, params.data.id), eq(activitiesTable.userId, req.user!.id)))
    .returning();
  if (!activity) { res.status(404).json({ error: "Activity not found" }); return; }
  res.json(activity);
});

router.delete("/activities/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const params = DeleteActivityParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await db.delete(sessionsTable).where(and(eq(sessionsTable.activityId, params.data.id), eq(sessionsTable.userId, req.user!.id)));
  const [deleted] = await db
    .delete(activitiesTable)
    .where(and(eq(activitiesTable.id, params.data.id), eq(activitiesTable.userId, req.user!.id)))
    .returning();
  if (!deleted) { res.status(404).json({ error: "Activity not found" }); return; }
  res.sendStatus(204);
});

router.get("/activities/:id/stats", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const params = GetActivityStatsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { id } = params.data;

  const [activity] = await db.select().from(activitiesTable)
    .where(and(eq(activitiesTable.id, id), eq(activitiesTable.userId, req.user!.id)));
  if (!activity) { res.status(404).json({ error: "Activity not found" }); return; }

  const sessionRows = await db.select().from(sessionsTable)
    .where(and(eq(sessionsTable.activityId, id), eq(sessionsTable.userId, req.user!.id)))
    .orderBy(sessionsTable.date);

  const totalSessions = sessionRows.length;
  const totalValue = sessionRows.reduce((sum, s) => sum + parseFloat(s.value), 0);
  const totalXpEarned = sessionRows.reduce((sum, s) => sum + s.xpEarned, 0);
  const averageValue = totalSessions > 0 ? totalValue / totalSessions : 0;

  let personalBestValue: number | null = null;
  let personalBestDuration: number | null = null;
  let personalBestXp: number | null = null;
  for (const s of sessionRows) {
    const v = parseFloat(s.value);
    if (personalBestValue === null || v > personalBestValue) personalBestValue = v;
    if (personalBestDuration === null || s.durationMinutes > personalBestDuration) personalBestDuration = s.durationMinutes;
    if (personalBestXp === null || s.xpEarned > personalBestXp) personalBestXp = s.xpEarned;
  }

  const uniqueDates = [...new Set(sessionRows.map((s) => s.date))].sort();
  let currentStreak = 0, longestStreak = 0, streak = 0;
  for (let i = 0; i < uniqueDates.length; i++) {
    if (i === 0) { streak = 1; }
    else {
      const diff = Math.round((new Date(uniqueDates[i]).getTime() - new Date(uniqueDates[i - 1]).getTime()) / 86400000);
      streak = diff === 1 ? streak + 1 : 1;
    }
    longestStreak = Math.max(longestStreak, streak);
  }
  if (uniqueDates.length > 0) {
    const diffDays = Math.round((new Date().setHours(0,0,0,0) - new Date(uniqueDates[uniqueDates.length - 1]).getTime()) / 86400000);
    currentStreak = diffDays <= 1 ? streak : 0;
  }

  const yearAgoStr = new Date(Date.now() - 365 * 86400000).toISOString().split("T")[0];
  const heatmapMap = new Map<string, { count: number; xp: number }>();
  for (const s of sessionRows) {
    if (s.date < yearAgoStr) continue;
    const ex = heatmapMap.get(s.date) ?? { count: 0, xp: 0 };
    heatmapMap.set(s.date, { count: ex.count + 1, xp: ex.xp + s.xpEarned });
  }
  const heatmap = Array.from(heatmapMap.entries()).map(([date, d]) => ({ date, ...d })).sort((a, b) => a.date.localeCompare(b.date));

  const recentSessions = sessionRows.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20).map((s) => ({
    ...s, activityName: activity.name, activityIcon: activity.icon, activityColor: activity.color, activityUnit: activity.unit, value: parseFloat(s.value),
  }));

  res.json({ activityId: id, totalSessions, totalValue, totalXpEarned, currentStreak, longestStreak, averageValue, recentSessions, heatmap, personalBestValue, personalBestDuration, personalBestXp });
});

export default router;
