// One definition of which Stripe subscription statuses still grant Share Plus.
//
// Stripe does not cancel a subscription when a card charge fails. It keeps the
// subscription alive and retries the card for days, and only ends it
// (`canceled` / `unpaid`) once the retries are exhausted or the member
// cancels. Treating a single failed charge as a cancellation locked paying
// members out of Share Plus while Stripe was still retrying their card, so the
// "still has access" set is spelled out once here and every gate — the
// webhook, the premium check, the profile Subscription tab, the promotion
// countdown, the contest leaderboard — reads it.

/** Subscription statuses that still grant Share Plus access. */
export const LIVE_SUBSCRIPTION_STATUSES = [
  "active",
  "trialing",
  "past_due",
] as const;

export type LiveSubscriptionStatus =
  (typeof LIVE_SUBSCRIPTION_STATUSES)[number];

/** True when a Stripe subscription status still grants access. */
export const isLiveSubscriptionStatus = (
  status: string | null | undefined,
): boolean =>
  !!status &&
  (LIVE_SUBSCRIPTION_STATUSES as readonly string[]).includes(status);
