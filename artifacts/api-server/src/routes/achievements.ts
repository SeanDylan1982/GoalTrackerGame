import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, achievementsTable, userAchievementsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/achievements", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = req.user.id;

  const all = await db.select().from(achievementsTable);
  const unlocked = await db.select().from(userAchievementsTable).where(eq(userAchievementsTable.userId, userId));
  const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u]));

  res.json(all.map((a) => {
    const u = unlockedMap.get(a.id);
    return { ...a, unlocked: !!u, unlockedAt: u?.unlockedAt?.toISOString() ?? null };
  }));
});

export default router;
