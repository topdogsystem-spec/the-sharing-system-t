// Premium entitlement check. Thin wrapper — the real work is a has_role RPC.
// Protected by requireSupabaseAuth so the caller's identity is verified.
//
// Returns the signed-in member's premium-role and admin-role status
// separately so the client hook can decide how "view as member" mode masks
// them: the admin role is masked (so the owner previews the gated
// experience), but the premium role (earned via subscription OR the 30-day
// "watched all videos" promotion) is NOT masked — a member who earned the
// promotion sees the Sharing Plus Link work even while an admin previews
// the member layout.
//
// getSubscriptionStatus — returns the member's full subscription + promotion
// status so the profile Subscription tab can distinguish a paid Stripe
// subscription (shows "Manage subscription") from a free 30-day promotion
// grant (shows the free-period info + an upgrade button).

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { revokeExpiredPromotionPremium } from "./promotion.server";
import { getSubscriptionStatusForUser } from "./premium.server";
import { claimPendingPremium } from "./payments-webhook.server";

export const getIsPremium = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Claim any pending Stripe payment the member made before their account
    // existed. The webhook stores the email in pending_premium_emails when it
    // can't find a matching user; here we grant the role + record the active
    // subscription the moment that member signs in. No-op if none pending.
    const memberEmail =
      context.claims?.email ?? context.claims?.["email"] ?? undefined;
    await claimPendingPremium(context.userId, memberEmail);

    // Lazy revocation: if the member's promotional premium grant has expired
    // and they are not an active paying subscriber, remove the premium role
    // so they revert to a non-premium member. No-op if no grant / still active.
    await revokeExpiredPromotionPremium(context.userId);

    // Check both premium and admin roles separately. Admins always get
    // access, but the client hook masks the admin role in "view as member"
    // mode while keeping the premium role (promotion/subscription) visible.
    //
    // An active subscription row also counts as premium on its own: the
    // billing record is the source of truth for a paying member, so a missing
    // or lagging 'premium' role row can never leave a paying subscriber
    // staring at an "Upgrade to Share Plus" prompt.
    // Same rule the share server functions use (see premium-entitlement), so
    // the button the member sees and the gate that accepts their click can
    // never disagree.
    const { getPremiumEntitlement } = await import(
      "./premium-entitlement.server"
    );
    return getPremiumEntitlement(context.userId);
  });

export const getSubscriptionStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return getSubscriptionStatusForUser(context.userId);
  });
