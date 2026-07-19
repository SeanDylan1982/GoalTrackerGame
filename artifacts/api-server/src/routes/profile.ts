import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, userProfileTable } from "@workspace/db";
import { UpdateProfileBody } from "@workspace/api-zod";
import {
  levelFromXp,
  xpInCurrentLevel,
  xpToNextLevel,
} from "../lib/gamification";

const router: IRouter = Router();

export function serializeProfile(profile: typeof userProfileTable.$inferSelect) {
  return {
    id: profile.id,
    userId: profile.userId,
    displayName: profile.displayName,
    totalXp: profile.totalXp,
    level: profile.level,
    currentStreak: profile.currentStreak,
    longestStreak: profile.longestStreak,
    totalSessions: profile.totalSessions,
    lastSessionDate: profile.lastSessionDate,
    xpInCurrentLevel: xpInCurrentLevel(profile.totalXp),
    xpToNextLevel: xpToNextLevel(profile.totalXp),
    updatedAt: profile.updatedAt,
  };
}

export async function getOrCreateProfile(userId: string) {
  const [existing] = await db
    .select()
    .from(userProfileTable)
    .where(eq(userProfileTable.userId, userId));

  if (existing) return existing;

  const [created] = await db
    .insert(userProfileTable)
    .values({ userId, displayName: "Player One" })
    .returning();

  return created;
}

router.get("/profile", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const profile = await getOrCreateProfile(req.user.id);
  res.json(serializeProfile(profile));
});

router.patch("/profile", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = UpdateProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const profile = await getOrCreateProfile(req.user.id);
  const [updated] = await db
    .update(userProfileTable)
    .set({ displayName: parsed.data.displayName })
    .where(eq(userProfileTable.id, profile.id))
    .returning();
  res.json(serializeProfile(updated));
});

export default router;
