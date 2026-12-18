// Pure promotion-status rules. Client-safe (no server-only imports) so the
// same decision can be unit tested and reused by the server helpers.
//
// A paid Share Plus subscription SUPERSEDES the free promotional grant. A
// member who upgraded keeps full access, so the free-period countdown — and
// its "your free-period stats will be deleted" warning — must never show for
// them, even if their old grant row is still sitting in the database.

import { PROMOTION_GRACE_DAYS } from "./promotion-config";

export type PromotionGrantRow = {
  expires_at: string;
  purge_at: string | null;
  purged_at: string | null;
};

export type PromotionStatus = {
  active: boolean;
  claimed: boolean;
  expiresAt: string | null;
  daysLeft: number | null;
  graceDaysLeft: number | null;
  purged: boolean;
  graceActive: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function computePromotionStatus(args: {
  windowActive: boolean;
  grant: PromotionGrantRow | null;
  hasActiveSubscription: boolean;
  now?: Date;
}): PromotionStatus {
  const { windowActive, grant, hasActiveSubscription } = args;
  const now = args.now ?? new Date();

  // No grant, or the member pays for Share Plus: nothing promotional applies.
  if (!grant || hasActiveSubscription) {
    return {
      active: windowActive,
      claimed: false,
      expiresAt: null,
      daysLeft: null,
      graceDaysLeft: null,
      purged: false,
      graceActive: false,
    };
  }

  const expiresAt = new Date(grant.expires_at);
  const purgeAt = grant.purge_at
    ? new Date(grant.purge_at)
    : new Date(expiresAt.getTime() + PROMOTION_GRACE_DAYS * DAY_MS);
  const purgedAt = grant.purged_at ? new Date(grant.purged_at) : null;

  const daysLeft = Math.max(
    0,
    Math.ceil((expiresAt.getTime() - now.getTime()) / DAY_MS),
  );
  const graceDaysLeft = Math.max(
    0,
    Math.ceil((purgeAt.getTime() - now.getTime()) / DAY_MS),
  );
  const graceActive = expiresAt <= now && purgeAt > now && !purgedAt;

  return {
    active: windowActive,
    claimed: true,
    expiresAt: grant.expires_at,
    daysLeft,
    graceDaysLeft,
    purged: !!purgedAt,
    graceActive,
  };
}
