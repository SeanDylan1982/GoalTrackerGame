import { Router, type IRouter } from "express";
import { sql, desc, gte } from "drizzle-orm";
import {
  db,
  activitiesTable,
  sessionsTable,
  achievementsTable,
  userAchievementsTable,
} from "@workspace/db";
import { getOrCreateProfile, serializeProfile } from "./profile";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const profile = await getOrCreateProfile();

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

  // Weekly XP: sum of xpEarned for sessions in the last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const weekStartDate = sevenDaysAgo.toISOString().split("T")[0];

  const weeklyXpResult = await db
    .select({ total: sql<number>`COALESCE(SUM(xp_earned), 0)::int` })
    .from(sessionsTable)
    .where(gte(sessionsTable.date, weekStartDate));
  const weeklyXp = weeklyXpResult[0]?.total ?? 0;

  // Achievement counts
  const totalAchievementsCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(achievementsTable);
  const unlockedAchievementsCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(userAchievementsTable);

  res.json({
    profile: serializeProfile(profile),
    recentSessions,
    topActivities,
    weeklyXp,
    unlockedAchievementsCount: unlockedAchievementsCount[0]?.count ?? 0,
    totalAchievementsCount: totalAchievementsCount[0]?.count ?? 0,
  });
});

export default router;
