// Server-only: read the entitlement signals for a member and apply the shared
// rule from ./premium-entitlement. Every server-side Share Plus gate uses
// isShareEntitled so it agrees with what the client was told.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  isPremiumFromSignals,
  isShareEntitledFromSignals,
  type PremiumSignals,
} from "./premium-entitlement";
import { isLiveSubscriptionStatus } from "./subscription-status";

export async function getPremiumSignals(
  userId: string,
): Promise<PremiumSignals> {
  const admin = supabaseAdmin;
  const [premiumRes, adminRes, subRes] = await Promise.all([
    admin.rpc("has_role", { _user_id: userId, _role: "premium" }),
    admin.rpc("has_role", { _user_id: userId, _role: "admin" }),
    admin
      .from("premium_subscriptions")
      .select("status")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  return {
    premiumRole: !!premiumRes.data && !premiumRes.error,
    adminRole: !!adminRes.data && !adminRes.error,
    // A past-due subscription still counts: Stripe keeps retrying the card and
    // the member keeps Share Plus until the subscription actually ends.
    activeSubscription: isLiveSubscriptionStatus(subRes.data?.status),
  };
}

export async function getPremiumEntitlement(userId: string): Promise<{
  premium: boolean;
  admin: boolean;
}> {
  const signals = await getPremiumSignals(userId);
  return {
    premium: isPremiumFromSignals(signals),
    admin: signals.adminRole,
  };
}

// Boolean form, for callers that return an empty payload instead of throwing.
export async function isShareEntitled(userId: string): Promise<boolean> {
  return isShareEntitledFromSignals(await getPremiumSignals(userId));
}

// The single gate for Share Plus features. Throws the same message every
// caller used before so existing client messaging is unchanged.
export async function assertShareEntitled(
  userId: string,
  message = "Forbidden: share pages are a premium feature",
): Promise<void> {
  if (!(await isShareEntitled(userId))) {
    throw new Error(message);
  }
}
