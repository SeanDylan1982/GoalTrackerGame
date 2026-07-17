import { Router, type IRouter } from "express";
import { eq, and, gte, sql } from "drizzle-orm";
import { db, goalsTable, sessionsTable, userProfileTable } from "@workspace/db";
import { getOrCreateProfile } from "./profile";

const router: IRouter = Router();

// ── Goal templates (hardcoded) ───────────────────────────────────────────────

const TEMPLATES = [
  // Consistency
  {
    title: "First Spark",
    description: "Log a session 3 days in a row to build momentum.",
    icon: "✨",
    targetType: "streak_days",
    targetValue: 3,
    period: "all_time",
    category: "consistency",
    difficulty: "beginner",
  },
  {
    title: "7-Day Warrior",
    description: "Maintain a 7-day streak. One week of discipline changes everything.",
    icon: "🔥",
    targetType: "streak_days",
    targetValue: 7,
    period: "all_time",
    category: "consistency",
    difficulty: "beginner",
  },
  {
    title: "Fortnight Fighter",
    description: "Stay consistent for 14 days straight. No days off.",
    icon: "⚔️",
    targetType: "streak_days",
    targetValue: 14,
    period: "all_time",
    category: "consistency",
    difficulty: "intermediate",
  },
  {
    title: "30-Day Legend",
    description: "A full month of daily practice. Legends are made in the grind.",
    icon: "🏆",
    targetType: "streak_days",
    targetValue: 30,
    period: "all_time",
    category: "consistency",
    difficulty: "advanced",
  },

  // Volume - all time
  {
    title: "Getting Started",
    description: "Complete your first 5 sessions and get comfortable with the habit.",
    icon: "🌱",
    targetType: "total_sessions",
    targetValue: 5,
    period: "all_time",
    category: "volume",
    difficulty: "beginner",
  },
  {
    title: "Session Centurion",
    description: "Log 25 total sessions. Consistency adds up.",
    icon: "🎯",
    targetType: "total_sessions",
    targetValue: 25,
    period: "all_time",
    category: "volume",
    difficulty: "intermediate",
  },
  {
    title: "Century Club",
    description: "Reach 100 total sessions. You're in rare company now.",
    icon: "💯",
    targetType: "total_sessions",
    targetValue: 100,
    period: "all_time",
    category: "volume",
    difficulty: "advanced",
  },

  // Volume - weekly
  {
    title: "Active Week",
    description: "Log 3 sessions in a single week. Build the weekly rhythm.",
    icon: "📅",
    targetType: "total_sessions",
    targetValue: 3,
    period: "weekly",
    category: "volume",
    difficulty: "beginner",
  },
  {
    title: "Weekly Grinder",
    description: "Complete 5 sessions this week. No excuses.",
    icon: "💪",
    targetType: "total_sessions",
    targetValue: 5,
    period: "weekly",
    category: "volume",
    difficulty: "intermediate",
  },

  // Volume - monthly
  {
    title: "Monthly Hustler",
    description: "Rack up 15 sessions this month. Make it a lifestyle.",
    icon: "📆",
    targetType: "total_sessions",
    targetValue: 15,
    period: "monthly",
    category: "volume",
    difficulty: "intermediate",
  },
  {
    title: "Monthly Machine",
    description: "Hit 25 sessions in one month. The best version of yourself.",
    icon: "🤖",
    targetType: "total_sessions",
    targetValue: 25,
    period: "monthly",
    category: "volume",
    difficulty: "advanced",
  },

  // XP / Dedication
  {
    title: "XP Hunter",
    description: "Earn 500 total XP. Every rep, every page, every minute counts.",
    icon: "⚡",
    targetType: "total_xp",
    targetValue: 500,
    period: "all_time",
    category: "dedication",
    difficulty: "beginner",
  },
  {
    title: "XP Collector",
    description: "Stack up 2,000 XP. Your dedication is paying off.",
    icon: "💎",
    targetType: "total_xp",
    targetValue: 2000,
    period: "all_time",
    category: "dedication",
    difficulty: "intermediate",
  },
  {
    title: "XP Master",
    description: "Accumulate 10,000 XP. You've truly put in the work.",
    icon: "👑",
    targetType: "total_xp",
    targetValue: 10000,
    period: "all_time",
    category: "dedication",
    difficulty: "advanced",
  },
  {
    title: "Weekly XP Blitz",
    description: "Earn 200 XP in a single week. Go hard.",
    icon: "🚀",
    targetType: "total_xp",
    targetValue: 200,
    period: "weekly",
    category: "dedication",
    difficulty: "intermediate",
  },
  {
    title: "Monthly Dedication",
    description: "Earn 750 XP in one month. Commitment is a superpower.",
    icon: "🌟",
    targetType: "total_xp",
    targetValue: 750,
    period: "monthly",
    category: "dedication",
    difficulty: "intermediate",
  },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function periodStart(period: string): string | null {
  const now = new Date();
  if (period === "weekly") {
    const day = now.getDay(); // 0=Sun
    const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Mon
    const monday = new Date(now.setDate(diff));
    return monday.toISOString().split("T")[0];
  }
  if (period === "monthly") {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  }
  return null; // all_time
}

async function computeProgress(
  targetType: string,
  targetValue: number,
  period: string,
  profileRow: { totalXp: number; currentStreak: number; totalSessions: number }
): Promise<{ current: number; progress: number }> {
  let current = 0;

  if (targetType === "streak_days") {
    current = profileRow.currentStreak;
  } else if (period === "all_time") {
    if (targetType === "total_sessions") current = profileRow.totalSessions;
    else if (targetType === "total_xp") current = profileRow.totalXp;
  } else {
    const start = periodStart(period);
    if (!start) {
      current = 0;
    } else {
      const rows = await db
        .select({
          total: targetType === "total_xp"
            ? sql<number>`coalesce(sum(${sessionsTable.xpEarned}), 0)`
            : sql<number>`count(*)`,
        })
        .from(sessionsTable)
        .where(gte(sessionsTable.date, start));
      current = Number(rows[0]?.total ?? 0);
    }
  }

  const progress = Math.min(current / targetValue, 1);
  return { current, progress };
}

// ── Routes ───────────────────────────────────────────────────────────────────

router.get("/goals/templates", (_req, res): void => {
  res.json(TEMPLATES);
});

router.get("/goals", async (_req, res): Promise<void> => {
  const profile = await getOrCreateProfile();
  const goals = await db.select().from(goalsTable).where(eq(goalsTable.status, "active"));

  const enriched = await Promise.all(
    goals.map(async (g) => {
      const { current, progress } = await computeProgress(
        g.targetType,
        g.targetValue,
        g.period,
        { totalXp: profile.totalXp, currentStreak: profile.currentStreak, totalSessions: profile.totalSessions }
      );
      const completed = progress >= 1;
      // Auto-complete if reached
      if (completed && g.status === "active") {
        await db.update(goalsTable).set({ status: "completed" }).where(eq(goalsTable.id, g.id));
      }
      return {
        id: g.id,
        title: g.title,
        description: g.description,
        icon: g.icon,
        targetType: g.targetType,
        targetValue: g.targetValue,
        period: g.period,
        status: completed ? "completed" : g.status,
        progress,
        current,
        adoptedAt: g.adoptedAt.toISOString(),
      };
    })
  );

  res.json(enriched);
});

router.post("/goals", async (req, res): Promise<void> => {
  const { title, description, icon, targetType, targetValue, period } = req.body as {
    title: string;
    description: string;
    icon: string;
    targetType: string;
    targetValue: number;
    period: string;
  };

  // Don't allow duplicates of the same active goal
  const existing = await db
    .select()
    .from(goalsTable)
    .where(
      and(
        eq(goalsTable.title, title),
        eq(goalsTable.status, "active")
      )
    );
  if (existing.length > 0) {
    res.status(409).json({ error: "This goal is already active." });
    return;
  }

  const [inserted] = await db
    .insert(goalsTable)
    .values({ title, description, icon, targetType, targetValue, period, status: "active" })
    .returning();

  const profile = await getOrCreateProfile();
  const { current, progress } = await computeProgress(
    inserted.targetType,
    inserted.targetValue,
    inserted.period,
    { totalXp: profile.totalXp, currentStreak: profile.currentStreak, totalSessions: profile.totalSessions }
  );

  res.status(201).json({
    id: inserted.id,
    title: inserted.title,
    description: inserted.description,
    icon: inserted.icon,
    targetType: inserted.targetType,
    targetValue: inserted.targetValue,
    period: inserted.period,
    status: inserted.status,
    progress,
    current,
    adoptedAt: inserted.adoptedAt.toISOString(),
  });
});

router.delete("/goals/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid goal id" });
    return;
  }
  await db.delete(goalsTable).where(eq(goalsTable.id, id));
  res.status(204).send();
});

export default router;
