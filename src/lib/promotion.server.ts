// Server-only helpers for the premium promotion. The promotion grants 30
// days of Share Plus (the 'premium' role) to any member who watches every
// distinct video in the library during the 7-day promotional window.
//
// Claiming: claimPromotionPremium verifies the window is active + the member
// has watched all videos, then grants the premium role + records a grant row
// expiring in 30 days. Idempotent.
//
// Revocation: revokeExpiredPromotionPremium runs lazily from getIsPremium on
// each page load. If the member's grant has expired and they are not an active
// paying subscriber, it removes the premium role so they revert to a
// non-premium member.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getAllDistinctVideoIds } from "@/components/videoCategories";
import {
  isPromotionWindowActive,
  PROMOTION_DURATION_DAYS,
} from "./promotion-config";

// Claim the promotional premium grant for a member. Verifies the promotion
// window is active and the member has watched every distinct video in the
// library, then grants the 'premium' role and records a grant row expiring
// in 30 days. Idempotent: returns the existing grant if already active.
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
    .select("expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) {
    const existingExpiry = new Date(existing.expires_at as string);
    if (existingExpiry > new Date()) {
      return { granted: true, expiresAt: existing.expires_at as string };
    }
  }

  // Grant the premium role + record the promotion grant (30 days).
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + PROMOTION_DURATION_DAYS * 24 * 60 * 60 * 1000,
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
      },
      { onConflict: "user_id" },
    );
  if (grantErr) {
    return { granted: false, expiresAt: null, reason: grantErr.message };
  }

  return { granted: true, expiresAt: expiresAt.toISOString() };
}

// Get the promotion status for a member: whether the window is active,
// whether they've claimed it, and the days remaining on their grant.
export async function getPromotionStatusForUser(userId: string): Promise<{
  active: boolean;
  claimed: boolean;
  expiresAt: string | null;
  daysLeft: number | null;
}> {
  const admin = supabaseAdmin;
  const active = isPromotionWindowActive();
  const { data: grant } = await admin
    .from("premium_promotion_grants")
    .select("expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (!grant) {
    return { active, claimed: false, expiresAt: null, daysLeft: null };
  }
  const expiresAt = new Date(grant.expires_at as string);
  const now = new Date();
  const msLeft = expiresAt.getTime() - now.getTime();
  const daysLeft = Math.max(0, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
  return {
    active,
    claimed: true,
    expiresAt: grant.expires_at as string,
    daysLeft,
  };
}

// Lazy revocation: if the member's promotion grant has expired and they are
// not an active paying subscriber, remove the premium role so they revert to
// a non-premium member. Called from the premium check on each page load.
// No-op if the member has no grant or the grant is still active.
export async function revokeExpiredPromotionPremium(
  userId: string,
): Promise<void> {
  const admin = supabaseAdmin;
  const { data: grant } = await admin
    .from("premium_promotion_grants")
    .select("expires_at")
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
  if (sub?.status === "active") return;

  // Revoke the premium role and remove the expired grant.
  await admin
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .eq("role", "premium");
  await admin.from("premium_promotion_grants").delete().eq("user_id", userId);
}
