import { Router, type IRouter } from "express";
import { eq, and, gte, sql } from "drizzle-orm";
import { db, goalsTable, sessionsTable, userProfileTable } from "@workspace/db";
import { getOrCreateProfile } from "./profile";

const router: IRouter = Router();

function requireAuth(req: any, res: any): boolean {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return false; }
  return true;
}

// ── Goal templates (hardcoded) ───────────────────────────────────────────────

const TEMPLATES = [
  { title: "First Spark", description: "Log a session 3 days in a row to build momentum.", icon: "✨", targetType: "streak_days", targetValue: 3, period: "all_time", category: "consistency", difficulty: "beginner" },
  { title: "7-Day Warrior", description: "Maintain a 7-day streak. One week of discipline changes everything.", icon: "🔥", targetType: "streak_days", targetValue: 7, period: "all_time", category: "consistency", difficulty: "beginner" },
  { title: "Fortnight Fighter", description: "Stay consistent for 14 days straight. No days off.", icon: "⚔️", targetType: "streak_days", targetValue: 14, period: "all_time", category: "consistency", difficulty: "intermediate" },
  { title: "30-Day Legend", description: "A full month of daily practice. Legends are made in the grind.", icon: "🏆", targetType: "streak_days", targetValue: 30, period: "all_time", category: "consistency", difficulty: "advanced" },
  { title: "Getting Started", description: "Complete your first 5 sessions and get comfortable with the habit.", icon: "🌱", targetType: "total_sessions", targetValue: 5, period: "all_time", category: "volume", difficulty: "beginner" },
  { title: "Solid Foundation", description: "Log 25 sessions total. You're building a real foundation.", icon: "🧱", targetType: "total_sessions", targetValue: 25, period: "all_time", category: "volume", difficulty: "beginner" },
  { title: "Centurion", description: "100 sessions logged. Triple digits means triple commitment.", icon: "💯", targetType: "total_sessions", targetValue: 100, period: "all_time", category: "volume", difficulty: "intermediate" },
  { title: "Weekly Hustle", description: "Log 5 sessions this week. Consistency beats intensity.", icon: "📆", targetType: "total_sessions", targetValue: 5, period: "weekly", category: "volume", difficulty: "beginner" },
  { title: "XP Seeker", description: "Earn 500 XP total. Every session brings you closer.", icon: "⚡", targetType: "total_xp", targetValue: 500, period: "all_time", category: "xp", difficulty: "beginner" },
  { title: "XP Grinder", description: "Accumulate 2,500 XP total. Grind mode: activated.", icon: "💎", targetType: "total_xp", targetValue: 2500, period: "all_time", category: "xp", difficulty: "intermediate" },
  { title: "Elite Earner", description: "Reach 10,000 XP. Elite status is earned, not given.", icon: "👑", targetType: "total_xp", targetValue: 10000, period: "all_time", category: "xp", difficulty: "advanced" },
  { title: "Weekly XP Rush", description: "Earn 300 XP this week. Push hard, recover, repeat.", icon: "🚀", targetType: "total_xp", targetValue: 300, period: "weekly", category: "xp", difficulty: "beginner" },
  { title: "Monthly XP Target", description: "1,000 XP in a month. One focused month changes everything.", icon: "🎯", targetType: "total_xp", targetValue: 1000, period: "monthly", category: "xp", difficulty: "intermediate" },
  { title: "Session Streak", description: "Log 10 sessions in a single month for a power month.", icon: "📈", targetType: "total_sessions", targetValue: 10, period: "monthly", category: "volume", difficulty: "beginner" },
  { title: "Monthly Marathon", description: "20 sessions this month. Every day, you're levelling up.", icon: "🏃", targetType: "total_sessions", targetValue: 20, period: "monthly", category: "volume", difficulty: "intermediate" },
  { title: "Ironman Month", description: "30 sessions in a single month. No excuses, only results.", icon: "🦾", targetType: "total_sessions", targetValue: 30, period: "monthly", category: "volume", difficulty: "advanced" },
];

// ── Progress computation ──────────────────────────────────────────────────────

async function computeProgress(
  targetType: string,
  targetValue: number,
  period: string,
  profile: { totalXp: number; currentStreak: number; totalSessions: number },
  userId: string
): Promise<{ current: number; progress: number }> {
  let current = 0;

  if (targetType === "streak_days") {
    current = profile.currentStreak;
  } else if (period === "all_time") {
    if (targetType === "total_xp") current = profile.totalXp;
    else if (targetType === "total_sessions") current = profile.totalSessions;
  } else {
    const now = new Date();
    let start: string;
    if (period === "weekly") {
      const d = new Date(now); d.setDate(d.getDate() - d.getDay());
      start = d.toISOString().split("T")[0];
    } else {
      start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    }

    if (targetType === "total_xp") {
      const [{ total }] = await db
        .select({ total: sql<number>`COALESCE(SUM(xp_earned), 0)::int` })
        .from(sessionsTable)
        .where(and(eq(sessionsTable.userId, userId), gte(sessionsTable.date, start)));
      current = Number(total ?? 0);
    } else if (targetType === "total_sessions") {
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(sessionsTable)
        .where(and(eq(sessionsTable.userId, userId), gte(sessionsTable.date, start)));
      current = Number(count ?? 0);
    }
  }

  return { current, progress: Math.min(current / targetValue, 1) };
}

// ── Routes ───────────────────────────────────────────────────────────────────

router.get("/goals/templates", (_req, res): void => {
  res.json(TEMPLATES);
});

router.get("/goals", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const userId = req.user!.id;
  const profile = await getOrCreateProfile(userId);
  const goals = await db.select().from(goalsTable).where(and(eq(goalsTable.userId, userId), eq(goalsTable.status, "active")));

  const enriched = await Promise.all(goals.map(async (g) => {
    const { current, progress } = await computeProgress(g.targetType, g.targetValue, g.period, { totalXp: profile.totalXp, currentStreak: profile.currentStreak, totalSessions: profile.totalSessions }, userId);
    const completed = progress >= 1;
    if (completed && g.status === "active") await db.update(goalsTable).set({ status: "completed" }).where(eq(goalsTable.id, g.id));
    return { id: g.id, title: g.title, description: g.description, icon: g.icon, targetType: g.targetType, targetValue: g.targetValue, period: g.period, status: completed ? "completed" : g.status, progress, current, adoptedAt: g.adoptedAt.toISOString() };
  }));

  res.json(enriched);
});

router.post("/goals", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const userId = req.user!.id;
  const { title, description, icon, targetType, targetValue, period } = req.body;

  const existing = await db.select().from(goalsTable).where(and(eq(goalsTable.userId, userId), eq(goalsTable.title, title), eq(goalsTable.status, "active")));
  if (existing.length > 0) { res.status(409).json({ error: "This goal is already active." }); return; }

  const [inserted] = await db.insert(goalsTable).values({ userId, title, description, icon, targetType, targetValue, period, status: "active" }).returning();
  const profile = await getOrCreateProfile(userId);
  const { current, progress } = await computeProgress(inserted.targetType, inserted.targetValue, inserted.period, { totalXp: profile.totalXp, currentStreak: profile.currentStreak, totalSessions: profile.totalSessions }, userId);

  res.status(201).json({ id: inserted.id, title: inserted.title, description: inserted.description, icon: inserted.icon, targetType: inserted.targetType, targetValue: inserted.targetValue, period: inserted.period, status: inserted.status, progress, current, adoptedAt: inserted.adoptedAt.toISOString() });
});

router.delete("/goals/:id", async (req, res): Promise<void> => {
  if (!requireAuth(req, res)) return;
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid goal id" }); return; }
  await db.delete(goalsTable).where(and(eq(goalsTable.id, id), eq(goalsTable.userId, req.user!.id)));
  res.status(204).send();
});

export default router;
