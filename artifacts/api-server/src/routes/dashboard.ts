import { Router, type IRouter } from "express";
import { sql, desc, gte, eq, and } from "drizzle-orm";
import { db, activitiesTable, sessionsTable, achievementsTable, userAchievementsTable, goalsTable } from "@workspace/db";
import { getOrCreateProfile, serializeProfile } from "./profile";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = req.user.id;

  const profile = await getOrCreateProfile(userId);
  const today = new Date().toISOString().split("T")[0];

  const recentSessionsRaw = await db.select().from(sessionsTable)
    .where(eq(sessionsTable.userId, userId))
    .orderBy(desc(sessionsTable.date), desc(sessionsTable.createdAt))
    .limit(10);

  const activityIds = [...new Set(recentSessionsRaw.map((s) => s.activityId))];
  let activityMap = new Map<number, any>();
  if (activityIds.length > 0) {
    const activities = await db.select().from(activitiesTable)
      .where(sql`${activitiesTable.id} = ANY(ARRAY[${sql.raw(activityIds.join(","))}]::int[])`);
    activityMap = new Map(activities.map((a) => [a.id, a]));
  }

  const recentSessions = recentSessionsRaw.map((s) => {
    const act = activityMap.get(s.activityId);
    return { ...s, activityName: act?.name ?? "Unknown", activityIcon: act?.icon ?? "🎯", activityColor: act?.color ?? "#6366f1", activityUnit: act?.unit ?? "sessions", value: parseFloat(s.value) };
  });

  const topActivities = await db.select().from(activitiesTable)
    .where(eq(activitiesTable.userId, userId))
    .orderBy(desc(activitiesTable.totalSessions))
    .limit(5);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const weekStartDate = sevenDaysAgo.toISOString().split("T")[0];

  const dailyXpRaw = await db
    .select({ date: sessionsTable.date, xp: sql<number>`COALESCE(SUM(xp_earned), 0)::int` })
    .from(sessionsTable)
    .where(and(eq(sessionsTable.userId, userId), gte(sessionsTable.date, weekStartDate)))
    .groupBy(sessionsTable.date);

  const xpByDate = new Map(dailyXpRaw.map((r) => [r.date, r.xp]));
  const dailyXp = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const dateStr = d.toISOString().split("T")[0];
    return { date: dateStr, xp: xpByDate.get(dateStr) ?? 0 };
  });

  const weeklyXp = dailyXp.reduce((sum, d) => sum + d.xp, 0);

  const [totalAch] = await db.select({ count: sql<number>`count(*)::int` }).from(achievementsTable);
  const [unlockedAch] = await db.select({ count: sql<number>`count(*)::int` }).from(userAchievementsTable).where(eq(userAchievementsTable.userId, userId));
  const [activeGoalsResult] = await db.select({ count: sql<number>`count(*)::int` }).from(goalsTable).where(and(eq(goalsTable.userId, userId), eq(goalsTable.status, "active")));
  const [todayResult] = await db.select({ count: sql<number>`count(*)::int` }).from(sessionsTable).where(and(eq(sessionsTable.userId, userId), eq(sessionsTable.date, today)));

  res.json({
    profile: serializeProfile(profile),
    recentSessions,
    topActivities,
    weeklyXp,
    dailyXp,
    activeGoalsCount: activeGoalsResult?.count ?? 0,
    todayHasSession: (todayResult?.count ?? 0) > 0,
    unlockedAchievementsCount: unlockedAch?.count ?? 0,
    totalAchievementsCount: totalAch?.count ?? 0,
  });
});

export default router;
