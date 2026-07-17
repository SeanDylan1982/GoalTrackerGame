import { Router, type IRouter } from "express";
import { db, achievementsTable, userAchievementsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/achievements", async (_req, res): Promise<void> => {
  const achievements = await db.select().from(achievementsTable);
  const unlocked = await db.select().from(userAchievementsTable);

  const unlockedMap = new Map(
    unlocked.map((u) => [u.achievementId, u.unlockedAt])
  );

  const result = achievements.map((a) => ({
    id: a.id,
    name: a.name,
    description: a.description,
    icon: a.icon,
    xpReward: a.xpReward,
    category: a.category,
    unlockedAt: unlockedMap.get(a.id)?.toISOString() ?? null,
  }));

  res.json(result);
});

export default router;
