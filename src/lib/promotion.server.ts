// Server-only helpers for the premium promotion. The promotion grants 30
// days of Share Plus (the 'premium' role) to any member who watches every
// distinct video in the library during the 7-day promotional window.
//
// Claiming: claimPromotionPremium verifies the window is active + the member
// has watched all videos, then grants the premium role + records a grant row
// expiring in 30 days (with a purge_at = expires_at + 3-day grace window).
// Idempotent.
//
// Revocation: revokeExpiredPromotionPremium runs lazily from getIsPremium on
// each page load. If the member's grant has expired and they are not an active
// paying subscriber, it removes the premium role so they revert to a
// non-premium member — but leaves the grant row so the grace-period countdown
// can still be shown. The grant row is only deleted once the member upgrades
// (active subscription) or after the grace period elapses and stats are purged.
//
// Stats purge: purgeExpiredPromotionStats runs lazily from getPromotionStatus.
// If the grace period (purge_at) has elapsed, the member has not upgraded, and
// stats have not already been purged, it deletes the member's free-period
// share stats (share_tokens, share_bundles, share_page_events created during
// the grant window) and records purged_at.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getAllDistinctVideoIds } from "@/components/videoCategories";
import {
  isPromotionWindowActive,
  PROMOTION_DURATION_DAYS,
  PROMOTION_GRACE_DAYS,
} from "./promotion-config";
import { computePromotionStatus } from "./promotion-status";
import { isLiveSubscriptionStatus } from "./subscription-status";

// Claim the promotional premium grant for a member. Verifies the promotion
// window is active and the member has watched every distinct video in the
// library, then grants the 'premium' role and records a grant row expiring
// in 30 days, with purge_at = expires_at + 3-day grace. Idempotent.
export async function claimPromotionPremium(userId: string): Promise<{
  granted: boolean;
  expiresAt: string | null;
  reason?: string;
}> {
  if (!isPromotionWindowActive()) {
    return { granted: false, expiresAt: null, reason: "promotion_over" };
  }

  const admin = supabaseAdmin;

  // Verify the member has watched every distinct video in the library.
  const allIds = new Set(getAllDistinctVideoIds());
  if (allIds.size === 0) {
    return { granted: false, expiresAt: null, reason: "no_videos" };
  }
  const { data: watchedRows } = await admin
    .from("watched_videos")
    .select("video_id")
    .eq("user_id", userId);
  const watchedSet = new Set(
    (watchedRows ?? []).map((r) => (r as { video_id: string }).video_id),
  );
  const allWatched = Array.from(allIds).every((id) => watchedSet.has(id));
  if (!allWatched) {
    return { granted: false, expiresAt: null, reason: "not_all_watched" };
  }

  // Already granted and still active? Return the existing grant.
  const { data: existing } = await admin
    .from("premium_promotion_grants")
    .select("expires_at, purge_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) {
    const existingExpiry = new Date(existing.expires_at as string);
    if (existingExpiry > new Date()) {
      return { granted: true, expiresAt: existing.expires_at as string };
    }
  }

  // Grant the premium role + record the promotion grant (30 days) + grace.
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + PROMOTION_DURATION_DAYS * 24 * 60 * 60 * 1000,
  );
  const purgeAt = new Date(
    expiresAt.getTime() + PROMOTION_GRACE_DAYS * 24 * 60 * 60 * 1000,
  );

  const { error: roleErr } = await admin
    .from("user_roles")
    .insert({ user_id: userId, role: "premium" });
  // 23505 = unique constraint — role already exists, which is fine.
  if (roleErr && roleErr.code !== "23505") {
    return { granted: false, expiresAt: null, reason: roleErr.message };
  }

  const { error: grantErr } = await admin
    .from("premium_promotion_grants")
    .upsert(
      {
        user_id: userId,
        granted_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        purge_at: purgeAt.toISOString(),
        purged_at: null,
      },
      { onConflict: "user_id" },
    );
  if (grantErr) {
    return { granted: false, expiresAt: null, reason: grantErr.message };
  }

  return { granted: true, expiresAt: expiresAt.toISOString() };
}

// Get the promotion status for a member: whether the window is active,
// whether they've claimed it, the days remaining on their grant, and the
// grace-period / purge state. Also runs lazy purge of expired grace-period
// stats before returning.
export async function getPromotionStatusForUser(userId: string): Promise<{
  active: boolean;
  claimed: boolean;
  expiresAt: string | null;
  daysLeft: number | null;
  graceDaysLeft: number | null;
  purged: boolean;
  graceActive: boolean;
}> {
  const admin = supabaseAdmin;
  const windowActive = isPromotionWindowActive();

  // Lazy purge: if the grace period has elapsed and the member hasn't
  // upgraded, delete their free-period stats.
  await purgeExpiredPromotionStats(userId);

  const { data: grant } = await admin
    .from("premium_promotion_grants")
    .select("expires_at, purge_at, purged_at")
    .eq("user_id", userId)
    .maybeSingle();

  // A paid subscription supersedes the promotional grant. A member who
  // upgraded keeps full access, so the free-period countdown — and its
  // "your free-period stats will be deleted" warning — must never show for
  // them. Clear the stale grant row so the banner stops appearing.
  const { data: sub } = await admin
    .from("premium_subscriptions")
    .select("status")
    .eq("user_id", userId)
    .maybeSingle();
  // A past-due subscription still counts as upgraded — Stripe is retrying the
  // card and the member keeps access, so the free-period countdown must not
  // reappear for them.
  const hasActiveSubscription = isLiveSubscriptionStatus(sub?.status);
  if (hasActiveSubscription && grant) {
    await admin.from("premium_promotion_grants").delete().eq("user_id", userId);
  }

  return computePromotionStatus({
    windowActive,
    grant: hasActiveSubscription
      ? null
      : ((grant as {
          expires_at: string;
          purge_at: string | null;
          purged_at: string | null;
        } | null) ?? null),
    hasActiveSubscription,
  });
}

// Lazy revocation: if the member's promotion grant has expired and they are
// not an active paying subscriber, remove the premium role so they revert to
// a non-premium member. The grant row is kept so the grace-period countdown
// can still be shown and stats can still be purged later. Called from the
// premium check on each page load. No-op if no grant or still active.
export async function revokeExpiredPromotionPremium(
  userId: string,
): Promise<void> {
  const admin = supabaseAdmin;
  const { data: grant } = await admin
    .from("premium_promotion_grants")
    .select("expires_at, purge_at, purged_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (!grant) return;
  const expiresAt = new Date(grant.expires_at as string);
  if (expiresAt >= new Date()) return; // still active — nothing to do.

  // Expired. Don't revoke if the member is an active paying subscriber.
  const { data: sub } = await admin
    .from("premium_subscriptions")
    .select("status")
    .eq("user_id", userId)
    .maybeSingle();
  if (isLiveSubscriptionStatus(sub?.status)) return;

  // Revoke the premium role. Keep the grant row for the grace-period countdown
  // and stats purge.
  await admin
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .eq("role", "premium");
}

// Lazy purge: if the grace period (purge_at) has elapsed, the member has not
// upgraded to an active subscription, and stats have not already been purged,
// delete the member's free-period share stats and record purged_at.
//
// "Free-period stats" = share_tokens, share_bundles, and share_page_events
// created between granted_at and purge_at. If the member upgraded, we keep
// everything (no purge) and clear the grant row.
export async function purgeExpiredPromotionStats(
  userId: string,
): Promise<void> {
  const admin = supabaseAdmin;
  const { data: grant } = await admin
    .from("premium_promotion_grants")
    .select("granted_at, expires_at, purge_at, purged_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (!grant) return;
  if (grant.purged_at) return; // already purged.

  const purgeAt = grant.purge_at
    ? new Date(grant.purge_at as string)
    : new Date(
        new Date(grant.expires_at as string).getTime() +
          PROMOTION_GRACE_DAYS * 24 * 60 * 60 * 1000,
      );
  if (purgeAt >= new Date()) return; // grace period still active.

  // If the member upgraded to an active subscription, retain all stats and
  // clear the grant row (no purge needed).
  const { data: sub } = await admin
    .from("premium_subscriptions")
    .select("status")
    .eq("user_id", userId)
    .maybeSingle();
  if (isLiveSubscriptionStatus(sub?.status)) {
    await admin.from("premium_promotion_grants").delete().eq("user_id", userId);
    return;
  }

  // Grace period elapsed, no upgrade — purge free-period stats.
  const grantedAt = grant.granted_at as string;

  // Delete share_page_events created during the free period.
  await admin
    .from("share_page_events")
    .delete()
    .eq("user_id", userId)
    .gte("occurred_at", grantedAt);

  // Delete share_tokens minted during the free period.
  await admin
    .from("share_tokens")
    .delete()
    .eq("user_id", userId)
    .gte("created_at", grantedAt);

  // Delete share_bundles minted during the free period.
  await admin
    .from("share_bundles")
    .delete()
    .eq("user_id", userId)
    .gte("created_at", grantedAt);

  // Record the purge so we don't run it again.
  await admin
    .from("premium_promotion_grants")
    .update({ purged_at: new Date().toISOString() })
    .eq("user_id", userId);
}
