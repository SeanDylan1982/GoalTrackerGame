/**
 * Gamification logic: XP calculation, level thresholds, streak management.
 */

/**
 * XP earned per session:
 * - 10 base XP
 * - 1 XP per 5 minutes of duration
 * - 2 XP per unit of value (capped at 50 bonus XP)
 * - Multiplied by the streak multiplier
 */
export function calculateXp(
  value: number,
  durationMinutes: number,
  multiplier = 1.0
): number {
  const base = 10;
  const durationBonus = Math.floor(durationMinutes / 5);
  const valueBonus = Math.min(Math.floor(value * 2), 50);
  return Math.round((base + durationBonus + valueBonus) * multiplier);
}

/**
 * Streak multiplier: longer streaks earn more XP per session.
 *  1–6 days  → 1.0×
 *  7–13 days → 1.25×
 * 14–29 days → 1.5×
 * 30+ days   → 2.0×
 */
export function streakMultiplier(streak: number): number {
  if (streak >= 30) return 2.0;
  if (streak >= 14) return 1.5;
  if (streak >= 7) return 1.25;
  return 1.0;
}

/**
 * Total XP required to reach a given level.
 * Level 1: 0 XP, Level 2: 100 XP, Level 3: 300 XP, Level 4: 600 XP...
 * Formula: sum(i * 100 for i in 1..level-1) = 100 * level * (level-1) / 2
 */
export function totalXpForLevel(level: number): number {
  if (level <= 1) return 0;
  return (100 * level * (level - 1)) / 2;
}

/**
 * XP required for the NEXT level from the current one.
 */
export function xpForNextLevel(level: number): number {
  return level * 100;
}

/**
 * Calculate level from total XP.
 */
export function levelFromXp(totalXp: number): number {
  let level = 1;
  while (totalXpForLevel(level + 1) <= totalXp) {
    level++;
  }
  return level;
}

/**
 * XP the player has within their current level (progress bar numerator).
 */
export function xpInCurrentLevel(totalXp: number): number {
  const level = levelFromXp(totalXp);
  return totalXp - totalXpForLevel(level);
}

/**
 * XP needed to complete the current level (progress bar denominator).
 */
export function xpToNextLevel(totalXp: number): number {
  const level = levelFromXp(totalXp);
  return xpForNextLevel(level);
}

/**
 * Compute new streak given the previous last session date and today's date.
 * Returns the new streak count.
 */
export function computeNewStreak(
  currentStreak: number,
  lastSessionDate: string | null,
  todayDate: string
): number {
  if (!lastSessionDate) return 1;

  const today = new Date(todayDate);
  const last = new Date(lastSessionDate);
  const diffMs = today.getTime() - last.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return currentStreak; // already logged today
  if (diffDays === 1) return currentStreak + 1; // consecutive day
  return 1; // streak broken
}
