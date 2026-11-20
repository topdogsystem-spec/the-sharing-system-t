// Premium entitlement check. Thin wrapper — the real work is a has_role RPC.
// Protected by requireSupabaseAuth so the caller's identity is verified.
//
// Returns true if the signed-in member has either the 'premium' role (paying
// subscriber OR a promotion grant) or the 'admin' role (admins always get full
// access). Used to gate the Sharing Plus Link button and the My Share Stats
// page.
//
// getSubscriptionStatus — returns the member's full subscription + promotion
// status so the profile Subscription tab can distinguish a paid Stripe
// subscription (shows "Manage subscription") from a free 30-day promotion
// grant (shows the free-period info + an upgrade button).

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { revokeExpiredPromotionPremium } from "./promotion.server";
import { getSubscriptionStatusForUser } from "./premium.server";

export const getIsPremium = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Lazy revocation: if the member's promotional premium grant has expired
    // and they are not an active paying subscriber, remove the premium role
    // so they revert to a non-premium member. No-op if no grant / still active.
    await revokeExpiredPromotionPremium(context.userId);

    // Check both premium and admin roles. Admins always get access.
    const [premiumRes, adminRes] = await Promise.all([
      admin.rpc("has_role", {
        _user_id: context.userId,
        _role: "premium",
      }),
      admin.rpc("has_role", {
        _user_id: context.userId,
        _role: "admin",
      }),
    ]);

    const isPremium = !!premiumRes.data && !premiumRes.error;
    const isAdmin = !!adminRes.data && !adminRes.error;

    return isPremium || isAdmin;
  });

export const getSubscriptionStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return getSubscriptionStatusForUser(context.userId);
  });
