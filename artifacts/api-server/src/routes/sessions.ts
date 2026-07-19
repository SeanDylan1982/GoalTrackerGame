import { Router, type IRouter } from "express";
import { eq, sql, desc, and, gte } from "drizzle-orm";
import {
  db,
  activitiesTable,
  sessionsTable,
  achievementsTable,
  userAchievementsTable,
  userProfileTable,
} from "@workspace/db";
import {
  CreateSessionBody,
  ListSessionsQueryParams,
  DeleteSessionParams,
} from "@workspace/api-zod";
import {
  calculateXp,
  computeNewStreak,
  levelFromXp,
  streakMultiplier,
} from "../lib/gamification";
import { getOrCreateProfile, serializeProfile } from "./profile";

const router: IRouter = Router();

async function checkAndUnlockAchievements(
  totalSessions: number,
  totalXp: number,
  currentStreak: number,
  totalActivities: number
): Promise<Array<{ id: number; name: string; description: string; icon: string; xpReward: number; category: string; unlockedAt: string | null }>> {
  const allAchievements = await db.select().from(achievementsTable);
  const alreadyUnlocked = await db.select().from(userAchievementsTable);
  const unlockedIds = new Set(alreadyUnlocked.map((u) => u.achievementId));

  const newlyUnlocked: typeof allAchievements = [];

  for (const achievement of allAchievements) {
    if (unlockedIds.has(achievement.id)) continue;

    let shouldUnlock = false;
    switch (achievement.requirementType) {
      case "sessions":
        shouldUnlock = totalSessions >= achievement.requirementThreshold;
        break;
      case "streak":
        shouldUnlock = currentStreak >= achievement.requirementThreshold;
        break;
      case "xp":
        shouldUnlock = totalXp >= achievement.requirementThreshold;
        break;
      case "activities":
        shouldUnlock = totalActivities >= achievement.requirementThreshold;
        break;
    }

    if (shouldUnlock) {
      newlyUnlocked.push(achievement);
      await db
        .insert(userAchievementsTable)
        .values({ achievementId: achievement.id });
    }
  }

  return newlyUnlocked.map((a) => ({
    id: a.id,
    name: a.name,
    description: a.description,
    icon: a.icon,
    xpReward: a.xpReward,
    category: a.category,
    unlockedAt: new Date().toISOString(),
  }));
}

router.get("/sessions", async (req, res): Promise<void> => {
  const queryParsed = ListSessionsQueryParams.safeParse(req.query);
  if (!queryParsed.success) {
    res.status(400).json({ error: queryParsed.error.message });
    return;
  }
  const { activityId, limit = 20 } = queryParsed.data;

  const conditions = activityId
    ? [eq(sessionsTable.activityId, activityId)]
    : [];

  const sessions = await db
    .select()
    .from(sessionsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(sessionsTable.date), desc(sessionsTable.createdAt))
    .limit(limit);

  const activityIds = [...new Set(sessions.map((s) => s.activityId))];
  const activities =
    activityIds.length > 0
      ? await db
          .select()
          .from(activitiesTable)
          .where(sql`${activitiesTable.id} = ANY(${sql.raw(`ARRAY[${activityIds.join(",")}]`)})`)
      : [];
  const activityMap = new Map(activities.map((a) => [a.id, a]));

  const enriched = sessions.map((s) => {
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

  res.json(enriched);
});

router.post("/sessions", async (req, res): Promise<void> => {
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { activityId, value, durationMinutes, notes } = parsed.data;
  // Convert Date object (from Zod coerce) to YYYY-MM-DD string
  const dateObj = parsed.data.date as unknown as Date;
  const date = dateObj instanceof Date
    ? dateObj.toISOString().split("T")[0]
    : String(parsed.data.date);

  const [activity] = await db
    .select()
    .from(activitiesTable)
    .where(eq(activitiesTable.id, activityId));
  if (!activity) {
    res.status(404).json({ error: "Activity not found" });
    return;
  }

  const profile = await getOrCreateProfile();

  // ── Streak multiplier ────────────────────────────────────────────────────
  // Use CURRENT streak (before updating it) to reward the ongoing streak
  const mult = streakMultiplier(profile.currentStreak);
  const baseXp = calculateXp(value, durationMinutes);
  const multipliedXp = calculateXp(value, durationMinutes, mult);

  // ── Combo bonus ──────────────────────────────────────────────────────────
  // +15 XP if the user logged a DIFFERENT activity on the same date today
  const todaySessions = await db
    .select({ activityId: sessionsTable.activityId })
    .from(sessionsTable)
    .where(and(eq(sessionsTable.date, date)));

  const todayActivityIds = new Set(todaySessions.map((s) => s.activityId));
  todayActivityIds.delete(activityId); // exclude current activity
  const comboBonus = todayActivityIds.size > 0 ? 15 : 0;

  const xpEarned = multipliedXp + comboBonus;

  // Insert session (store base XP; profile gets total)
  const [session] = await db
    .insert(sessionsTable)
    .values({
      activityId,
      value: String(value),
      durationMinutes,
      notes: notes ?? null,
      xpEarned,
      date,
    })
    .returning();

  // Update activity counters
  await db
    .update(activitiesTable)
    .set({
      totalSessions: activity.totalSessions + 1,
      totalXpEarned: activity.totalXpEarned + xpEarned,
    })
    .where(eq(activitiesTable.id, activityId));

  // Update streak
  const newStreak = computeNewStreak(
    profile.currentStreak,
    profile.lastSessionDate,
    date
  );
  const newLongest = Math.max(profile.longestStreak, newStreak);
  const newTotalXp = profile.totalXp + xpEarned;
  const newTotalSessions = profile.totalSessions + 1;
  const oldLevel = levelFromXp(profile.totalXp);
  const newLevel = levelFromXp(newTotalXp);
  const leveledUp = newLevel > oldLevel;

  const [updatedProfile] = await db
    .update(userProfileTable)
    .set({
      totalXp: newTotalXp,
      level: newLevel,
      currentStreak: newStreak,
      longestStreak: newLongest,
      totalSessions: newTotalSessions,
      lastSessionDate: date,
    })
    .where(eq(userProfileTable.id, profile.id))
    .returning();

  // Check achievements
  const activityCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(activitiesTable);
  const totalActivities = activityCount[0]?.count ?? 0;

  const newAchievements = await checkAndUnlockAchievements(
    newTotalSessions,
    newTotalXp,
    newStreak,
    totalActivities
  );

  // If achievements have XP rewards, add to profile
  const achievementXp = newAchievements.reduce((sum, a) => sum + a.xpReward, 0);
  let finalProfile = updatedProfile;
  if (achievementXp > 0) {
    const [fp] = await db
      .update(userProfileTable)
      .set({ totalXp: newTotalXp + achievementXp })
      .where(eq(userProfileTable.id, profile.id))
      .returning();
    finalProfile = fp;
  }

  const enrichedSession = {
    ...session,
    activityName: activity.name,
    activityIcon: activity.icon,
    activityColor: activity.color,
    activityUnit: activity.unit,
    value: parseFloat(session.value),
  };

  res.status(201).json({
    session: enrichedSession,
    xpEarned: xpEarned + achievementXp,
    baseXp,
    streakMultiplier: mult,
    comboBonus,
    newLevel,
    leveledUp,
    newAchievements,
    profile: serializeProfile(finalProfile),
  });
});

router.delete("/sessions/:id", async (req, res): Promise<void> => {
  const params = DeleteSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db
    .delete(sessionsTable)
    .where(eq(sessionsTable.id, params.data.id))
    .returning();
  if (!deleted) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
