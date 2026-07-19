import { Router, type IRouter } from "express";
import { eq, sql, desc, and, gte } from "drizzle-orm";
import {
  db, activitiesTable, sessionsTable, achievementsTable,
  userAchievementsTable, userProfileTable,
} from "@workspace/db";
import { CreateSessionBody, ListSessionsQueryParams, DeleteSessionParams } from "@workspace/api-zod";
import { calculateXp, computeNewStreak, levelFromXp, streakMultiplier } from "../lib/gamification";
import { getOrCreateProfile, serializeProfile } from "./profile";

const router: IRouter = Router();

async function checkAndUnlockAchievements(userId: string, totalSessions: number, totalXp: number, currentStreak: number, totalActivities: number) {
  const allAchievements = await db.select().from(achievementsTable);
  const alreadyUnlocked = await db.select().from(userAchievementsTable).where(eq(userAchievementsTable.userId, userId));
  const unlockedIds = new Set(alreadyUnlocked.map((u) => u.achievementId));
  const newlyUnlocked = [];

  for (const achievement of allAchievements) {
    if (unlockedIds.has(achievement.id)) continue;
    let shouldUnlock = false;
    switch (achievement.requirementType) {
      case "sessions": shouldUnlock = totalSessions >= achievement.requirementThreshold; break;
      case "streak": shouldUnlock = currentStreak >= achievement.requirementThreshold; break;
      case "xp": shouldUnlock = totalXp >= achievement.requirementThreshold; break;
      case "activities": shouldUnlock = totalActivities >= achievement.requirementThreshold; break;
    }
    if (shouldUnlock) {
      newlyUnlocked.push(achievement);
      await db.insert(userAchievementsTable).values({ achievementId: achievement.id, userId });
    }
  }
  return newlyUnlocked.map((a) => ({ ...a, unlockedAt: new Date().toISOString() }));
}

router.get("/sessions", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const queryParsed = ListSessionsQueryParams.safeParse(req.query);
  if (!queryParsed.success) { res.status(400).json({ error: queryParsed.error.message }); return; }
  const { activityId, limit = 20 } = queryParsed.data;

  const conditions = [eq(sessionsTable.userId, req.user.id)];
  if (activityId) conditions.push(eq(sessionsTable.activityId, activityId));

  const sessions = await db.select().from(sessionsTable)
    .where(and(...conditions))
    .orderBy(desc(sessionsTable.date), desc(sessionsTable.createdAt))
    .limit(limit);

  const activityIds = [...new Set(sessions.map((s) => s.activityId))];
  let activityMap = new Map<number, any>();
  if (activityIds.length > 0) {
    const activities = await db.select().from(activitiesTable)
      .where(sql`${activitiesTable.id} = ANY(ARRAY[${sql.raw(activityIds.join(","))}]::int[])`);
    activityMap = new Map(activities.map((a) => [a.id, a]));
  }

  res.json(sessions.map((s) => {
    const act = activityMap.get(s.activityId);
    return { ...s, activityName: act?.name ?? "Unknown", activityIcon: act?.icon ?? "🎯", activityColor: act?.color ?? "#6366f1", activityUnit: act?.unit ?? "sessions", value: parseFloat(s.value) };
  }));
});

router.post("/sessions", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { activityId, value, durationMinutes, notes } = parsed.data;
  const dateObj = parsed.data.date as unknown as Date;
  const date = dateObj instanceof Date ? dateObj.toISOString().split("T")[0] : String(parsed.data.date);

  const userId = req.user.id;

  const [activity] = await db.select().from(activitiesTable)
    .where(and(eq(activitiesTable.id, activityId), eq(activitiesTable.userId, userId)));
  if (!activity) { res.status(404).json({ error: "Activity not found" }); return; }

  const profile = await getOrCreateProfile(userId);
  const mult = streakMultiplier(profile.currentStreak);
  const baseXp = calculateXp(value, durationMinutes);
  const multipliedXp = calculateXp(value, durationMinutes, mult);

  const todaySessions = await db.select({ activityId: sessionsTable.activityId }).from(sessionsTable)
    .where(and(eq(sessionsTable.userId, userId), eq(sessionsTable.date, date)));
  const todayActivityIds = new Set(todaySessions.map((s) => s.activityId));
  todayActivityIds.delete(activityId);
  const comboBonus = todayActivityIds.size > 0 ? 15 : 0;
  const xpEarned = multipliedXp + comboBonus;

  const [session] = await db.insert(sessionsTable)
    .values({ userId, activityId, value: String(value), durationMinutes, notes: notes ?? null, xpEarned, date })
    .returning();

  await db.update(activitiesTable).set({ totalSessions: activity.totalSessions + 1, totalXpEarned: activity.totalXpEarned + xpEarned }).where(eq(activitiesTable.id, activityId));

  const newStreak = computeNewStreak(profile.currentStreak, profile.lastSessionDate, date);
  const newTotalXp = profile.totalXp + xpEarned;
  const newTotalSessions = profile.totalSessions + 1;
  const newLevel = levelFromXp(newTotalXp);
  const leveledUp = newLevel > levelFromXp(profile.totalXp);

  const [updatedProfile] = await db.update(userProfileTable)
    .set({ totalXp: newTotalXp, level: newLevel, currentStreak: newStreak, longestStreak: Math.max(profile.longestStreak, newStreak), totalSessions: newTotalSessions, lastSessionDate: date })
    .where(eq(userProfileTable.id, profile.id))
    .returning();

  const activityCount = await db.select({ count: sql<number>`count(*)::int` }).from(activitiesTable).where(eq(activitiesTable.userId, userId));
  const newAchievements = await checkAndUnlockAchievements(userId, newTotalSessions, newTotalXp, newStreak, activityCount[0]?.count ?? 0);

  const achievementXp = newAchievements.reduce((sum, a) => sum + a.xpReward, 0);
  let finalProfile = updatedProfile;
  if (achievementXp > 0) {
    const [fp] = await db.update(userProfileTable).set({ totalXp: newTotalXp + achievementXp }).where(eq(userProfileTable.id, profile.id)).returning();
    finalProfile = fp;
  }

  res.status(201).json({
    session: { ...session, activityName: activity.name, activityIcon: activity.icon, activityColor: activity.color, activityUnit: activity.unit, value: parseFloat(session.value) },
    xpEarned: xpEarned + achievementXp, baseXp, streakMultiplier: mult, comboBonus, newLevel, leveledUp, newAchievements, profile: serializeProfile(finalProfile),
  });
});

router.delete("/sessions/:id", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = DeleteSessionParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [deleted] = await db.delete(sessionsTable)
    .where(and(eq(sessionsTable.id, params.data.id), eq(sessionsTable.userId, req.user.id)))
    .returning();
  if (!deleted) { res.status(404).json({ error: "Session not found" }); return; }
  res.sendStatus(204);
});

export default router;
