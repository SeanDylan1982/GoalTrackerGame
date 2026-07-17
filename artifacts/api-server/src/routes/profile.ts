import { Router, type IRouter } from "express";
import { db, userProfileTable } from "@workspace/db";
import { UpdateProfileBody } from "@workspace/api-zod";
import { eq } from "drizzle-orm";
import {
  levelFromXp,
  xpInCurrentLevel,
  xpToNextLevel,
} from "../lib/gamification";

const router: IRouter = Router();

async function getOrCreateProfile() {
  let [profile] = await db.select().from(userProfileTable).limit(1);
  if (!profile) {
    [profile] = await db.insert(userProfileTable).values({}).returning();
  }
  return profile;
}

export function serializeProfile(profile: {
  id: number;
  displayName: string;
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  totalSessions: number;
  lastSessionDate: string | null;
}) {
  const level = levelFromXp(profile.totalXp);
  return {
    id: profile.id,
    displayName: profile.displayName,
    totalXp: profile.totalXp,
    level,
    xpInCurrentLevel: xpInCurrentLevel(profile.totalXp),
    xpToNextLevel: xpToNextLevel(profile.totalXp),
    currentStreak: profile.currentStreak,
    longestStreak: profile.longestStreak,
    totalSessions: profile.totalSessions,
    lastSessionDate: profile.lastSessionDate ?? null,
  };
}

router.get("/profile", async (_req, res): Promise<void> => {
  const profile = await getOrCreateProfile();
  res.json(serializeProfile(profile));
});

router.patch("/profile", async (req, res): Promise<void> => {
  const parsed = UpdateProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const profile = await getOrCreateProfile();
  const [updated] = await db
    .update(userProfileTable)
    .set({ displayName: parsed.data.displayName })
    .where(eq(userProfileTable.id, profile.id))
    .returning();
  res.json(serializeProfile(updated));
});

export { getOrCreateProfile };
export default router;
