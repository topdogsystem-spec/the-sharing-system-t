// Prospect "heat" scoring for the member contact manager.
//
// The goal is a single number a member can scan to decide who to follow up
// with first. It rewards the signals that actually predict a sale — a Buy Now
// click, a Learn More click, a finished video, a recorded purchase — and decays
// when a prospect goes quiet, so an old burst of activity does not keep someone
// "hot" forever.
//
// Pure and dependency-free so it can be unit tested.

import type { ContactStats, ContactTier } from "./contact-types";

export const HOT_THRESHOLD = 60;
export const WARM_THRESHOLD = 30;
export const COOL_THRESHOLD = 10;

export type ScoreInput = Pick<
  ContactStats,
  | "pageViews"
  | "buyClicks"
  | "learnMoreClicks"
  | "completions"
  | "linksSent"
  | "purchased"
  | "lastActivityAt"
> & {
  /** Injectable clock for tests. Defaults to now. */
  now?: Date;
};

const cap = (value: number, max: number) =>
  Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), max);

/** Recency bonus: 15 within 2 days, 10 within a week, 5 within two weeks. */
export function recencyBonus(
  lastActivityAt: string | null,
  now: Date = new Date(),
): number {
  if (!lastActivityAt) return 0;
  const then = new Date(lastActivityAt).getTime();
  if (Number.isNaN(then)) return 0;
  const days = (now.getTime() - then) / 86_400_000;
  if (days < 0) return 15; // clock skew — treat as just now
  if (days <= 2) return 15;
  if (days <= 7) return 10;
  if (days <= 14) return 5;
  return 0;
}

export function tierForScore(score: number): ContactTier {
  if (score >= HOT_THRESHOLD) return "hot";
  if (score >= WARM_THRESHOLD) return "warm";
  if (score >= COOL_THRESHOLD) return "cool";
  return "cold";
}

/**
 * Score a contact 0–100.
 *
 * Weights (before the 100 cap):
 *   page views        2 each, max 10 views  → 20
 *   Buy Now clicks    9 each, max 5 clicks  → 45
 *   Learn More clicks 9 each, max 5 clicks  → 45
 *   completions       5 each, max 5         → 25
 *   links sent        2 each, max 4         →  8
 *   recency           up to 15
 *
 * A recorded purchase is tracked for the member (it shows as a customer badge)
 * but adds no points of its own — the Buy Now click is what moves the score.
 *
 * Both click signals also set a floor, so the number and the temperature always
 * agree:
 *   - A Buy Now click is the goal of every share, so one click makes the
 *     prospect Hot immediately (score floored at the Hot threshold).
 *   - A Learn More click shows real product interest, so one click makes the
 *     prospect Warm immediately (score floored at the Warm threshold).
 * Everything else keeps calculating from there (more clicks, views, completions
 * and recency still add points up to the 100 cap) — and because the floors are
 * re-applied on every scoring pass, a prospect who clicked stays at least Warm
 * even after they go quiet.
 */
export function scoreContact(input: ScoreInput): {
  score: number;
  tier: ContactTier;
} {
  const raw =
    cap(input.pageViews, 10) * 2 +
    cap(input.buyClicks, 5) * 9 +
    cap(input.learnMoreClicks, 5) * 9 +
    cap(input.completions, 5) * 5 +
    cap(input.linksSent, 4) * 2 +
    recencyBonus(input.lastActivityAt, input.now ?? new Date());

  const calculated = Math.min(100, Math.round(raw));

  if (input.buyClicks >= 1) {
    return { score: Math.max(calculated, HOT_THRESHOLD), tier: "hot" };
  }

  if (input.learnMoreClicks >= 1) {
    const floored = Math.max(calculated, WARM_THRESHOLD);
    return { score: floored, tier: tierForScore(floored) };
  }

  return { score: calculated, tier: tierForScore(calculated) };
}
