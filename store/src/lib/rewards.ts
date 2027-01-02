import type { RewardEntry, RewardTier } from "./store-v3-types";

export const REWARD_POINTS_PER_100_RUPEES = 2; // Non-cash demo loyalty rule
export const MAX_REDEEM_RATIO = 0.2; // Preview max 20% discount value (1 pt = ₹0.50 demo value)
export const POINT_DEMO_VALUE_PAISE = 50;

export interface RewardSummary {
  pointsBalance: number;
  lifetimeEarned: number;
  tier: RewardTier;
  nextTier: RewardTier | null;
  pointsToNextTier: number;
  demoRedemptionValuePaise: number;
}

export function getRewardTier(lifetimeEarned: number): {
  tier: RewardTier;
  nextTier: RewardTier | null;
  pointsToNextTier: number;
} {
  if (lifetimeEarned >= 2500) {
    return { tier: "Platinum", nextTier: null, pointsToNextTier: 0 };
  }
  if (lifetimeEarned >= 1000) {
    return { tier: "Gold", nextTier: "Platinum", pointsToNextTier: 2500 - lifetimeEarned };
  }
  if (lifetimeEarned >= 300) {
    return { tier: "Silver", nextTier: "Gold", pointsToNextTier: 1000 - lifetimeEarned };
  }
  return { tier: "Bronze", nextTier: "Silver", pointsToNextTier: 300 - lifetimeEarned };
}

export function summarizeRewards(ledger: RewardEntry[]): RewardSummary {
  let pointsBalance = 0;
  let lifetimeEarned = 0;
  for (const entry of ledger) {
    pointsBalance += entry.pointsDelta;
    if (entry.pointsDelta > 0) lifetimeEarned += entry.pointsDelta;
  }
  pointsBalance = Math.max(0, pointsBalance);
  const { tier, nextTier, pointsToNextTier } = getRewardTier(lifetimeEarned);
  return {
    pointsBalance,
    lifetimeEarned,
    tier,
    nextTier,
    pointsToNextTier,
    demoRedemptionValuePaise: pointsBalance * POINT_DEMO_VALUE_PAISE,
  };
}

/** Calculates demo points earned from integer-paise selling total (rounded down). */
export function calculateEarnedPoints(totalPaise: number): number {
  if (!Number.isFinite(totalPaise) || totalPaise <= 0) return 0;
  const rupees = Math.floor(totalPaise / 100);
  return Math.floor(rupees / 100) * REWARD_POINTS_PER_100_RUPEES;
}

/** Appends a ledger entry only if `eventKey` has not been recorded before (duplicate-safe). */
export function appendRewardEntrySafe(
  ledger: RewardEntry[],
  next: RewardEntry
): { ledger: RewardEntry[]; applied: boolean } {
  if (ledger.some((e) => e.eventKey === next.eventKey)) {
    return { ledger, applied: false };
  }
  return { ledger: [next, ...ledger], applied: true };
}
