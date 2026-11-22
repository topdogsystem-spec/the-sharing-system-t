// Client-safe promotion window configuration. No server-only imports so this
// can be imported by client components (the promotion banner, the stats-page
// countdown) and server modules alike.
//
// Promotion: members who watch every video in the library during the 7-day
// window get 30 days of Share Plus (premium) free. After 30 days the grant
// expires and the premium role is revoked (unless they subscribed). They then
// get a 3-day grace window to upgrade before their free-period stats are purged.

// Promotion window: starts 2026-11-16, active for 7 days (through 2026-11-23
// at midnight Pacific time = 08:00 UTC, since PST is UTC−8).
export const PROMOTION_START = "2026-11-16T00:00:00Z";
export const PROMOTION_END = "2026-11-23T08:00:00Z";
export const PROMOTION_DURATION_DAYS = 30;
export const PROMOTION_GRACE_DAYS = 3;

export const isPromotionWindowActive = (): boolean => {
  const now = new Date();
  const start = new Date(PROMOTION_START);
  const end = new Date(PROMOTION_END);
  return now >= start && now < end;
};
