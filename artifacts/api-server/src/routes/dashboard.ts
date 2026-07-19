import { Router, type IRouter } from "express";
import { sql, desc, gte, eq } from "drizzle-orm";
import {
  db,
  activitiesTable,
  sessionsTable,
  achievementsTable,
  userAchievementsTable,
  goalsTable,
} from "@workspace/db";
import { getOrCreateProfile, serializeProfile } from "./profile";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const profile = await getOrCreateProfile();

  // Today's date string
  const today = new Date().toISOString().split("T")[0];

  // Recent sessions with activity info
  const recentSessionsRaw = await db
    .select()
    .from(sessionsTable)
    .orderBy(desc(sessionsTable.date), desc(sessionsTable.createdAt))
    .limit(10);

  const activityIds = [...new Set(recentSessionsRaw.map((s) => s.activityId))];
  let activityMap = new Map<number, { name: string; icon: string; color: string; unit: string }>();
  if (activityIds.length > 0) {
    const activities = await db
      .select()
      .from(activitiesTable)
      .where(sql`${activitiesTable.id} = ANY(ARRAY[${sql.raw(activityIds.join(","))}]::int[])`);
    activityMap = new Map(activities.map((a) => [a.id, a]));
  }

  const recentSessions = recentSessionsRaw.map((s) => {
    const act = activityMap.get(s.activityId);
    return {
      ...s,
      activityName: act?.name ?? "Unknown",
      activityIcon: act?.icon ?? "🎯",
      activityColor: act?.color ?? "#6366f1",
      activityUnit: act?.unit ?? "sessions",
      value: parseFloat(s.value),
    };
  });

  // Top activities by total sessions
  const topActivities = await db
    .select()
    .from(activitiesTable)
    .orderBy(desc(activitiesTable.totalSessions))
    .limit(5);

  // Daily XP for last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const weekStartDate = sevenDaysAgo.toISOString().split("T")[0];

  const dailyXpRaw = await db
    .select({
      date: sessionsTable.date,
      xp: sql<number>`COALESCE(SUM(xp_earned), 0)::int`,
    })
    .from(sessionsTable)
    .where(gte(sessionsTable.date, weekStartDate))
    .groupBy(sessionsTable.date);

  const xpByDate = new Map(dailyXpRaw.map((r) => [r.date, r.xp]));

  // Build 7-day array (fill missing dates with 0)
  const dailyXp = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateStr = d.toISOString().split("T")[0];
    return { date: dateStr, xp: xpByDate.get(dateStr) ?? 0 };
  });

  const weeklyXp = dailyXp.reduce((sum, d) => sum + d.xp, 0);

  // Achievement counts
  const totalAchievementsCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(achievementsTable);
  const unlockedAchievementsCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(userAchievementsTable);

  // Active goals count
  const activeGoalsResult = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(goalsTable)
    .where(eq(goalsTable.status, "active"));
  const activeGoalsCount = activeGoalsResult[0]?.count ?? 0;

  // Has the user logged anything today?
  const todaySessionsResult = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(sessionsTable)
    .where(eq(sessionsTable.date, today));
  const todayHasSession = (todaySessionsResult[0]?.count ?? 0) > 0;

  res.json({
    profile: serializeProfile(profile),
    recentSessions,
    topActivities,
    weeklyXp,
    dailyXp,
    activeGoalsCount,
    todayHasSession,
    unlockedAchievementsCount: unlockedAchievementsCount[0]?.count ?? 0,
    totalAchievementsCount: totalAchievementsCount[0]?.count ?? 0,
  });
});

export default router;
