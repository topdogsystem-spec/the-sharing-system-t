// Server-only helpers for premium subscription status. Separated from
// premium.functions.ts (a thin createServerFn wrapper) per the splitting rule.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  revokeExpiredPromotionPremium,
  getPromotionStatusForUser,
} from "./promotion.server";
import { PROMOTION_DURATION_DAYS } from "./promotion-config";

// Returns the signed-in member's subscription + promotion status so the
// profile Subscription tab can show the right surface:
//   - an active Stripe subscription -> show the "Manage subscription" button
//   - a claimed promotion (not upgraded) -> show the free-period info + upgrade
//   - neither -> show the "no active subscription" message
//
// Lazy-revokes an expired promotion grant first (so the paid-vs-free
// distinction stays accurate), then reads premium_subscriptions and the
// promotion grant.
export async function getSubscriptionStatusForUser(userId: string): Promise<{
  hasActiveSubscription: boolean;
  promotion: {
    claimed: boolean;
    daysLeft: number | null;
    totalDays: number;
    graceActive: boolean;
    graceDaysLeft: number | null;
    purged: boolean;
  };
}> {
  const admin = supabaseAdmin;

  // Lazy revocation: if the promotion grant expired and they haven't
  // upgraded, the premium role is removed. Keeps the status accurate.
  await revokeExpiredPromotionPremium(userId);

  const { data: sub } = await admin
    .from("premium_subscriptions")
    .select("status")
    .eq("user_id", userId)
    .maybeSingle();
  const hasActiveSubscription = sub?.status === "active";

  const promo = await getPromotionStatusForUser(userId);

  return {
    hasActiveSubscription,
    promotion: {
      claimed: promo.claimed,
      daysLeft: promo.daysLeft,
      totalDays: PROMOTION_DURATION_DAYS,
      graceActive: promo.graceActive,
      graceDaysLeft: promo.graceDaysLeft,
      purged: promo.purged,
    },
  };
}
