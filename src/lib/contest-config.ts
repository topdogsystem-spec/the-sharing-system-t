// Client-safe configuration for the Holiday Sharing Contest. No server-only
// imports, so the member announcement popup, the admin leaderboard, and the
// server-side aggregation all read the same window.
//
// Contest: Dec 17 2026 through the end of Dec 31 2026 (extended to run through
// midnight tonight). Two segments are scored from the share-page analytics
// already recorded per rep:
//   1. Clicks  — a prospect's first "Learn More" or "Shop Now" click
//   2. Views   — a prospect's first page view
// Each prospect counts once per segment, no matter how many times they click
// or view. Only Share Plus members are eligible.

// Midnight Pacific (PST = UTC−8) on Dec 17 2026, expressed in UTC.
export const CONTEST_START = "2026-12-17T08:00:00Z";
// Midnight Pacific tonight — the end of Dec 31 2026 — so the contest stays open
// through the whole final day instead of closing at its start.
export const CONTEST_END = "2027-01-01T08:00:00Z";

// The member popup starts announcing the contest before it opens.
export const CONTEST_ANNOUNCE_START = "2026-12-15T00:00:00Z";

// Contest name, shown on the leaderboard cards and in the announcement popup.
export const CONTEST_NAME = "Holiday Sharing Contest";

// Human-readable window used in the popup and the leaderboard cards.
export const CONTEST_DATE_LABEL = "December 17 – December 31, 2026";

// Prize for each segment, in dollars of Life's Abundance gift certificate.
// Shown on the member-facing leaderboard so the incentive stays visible.
export const CONTEST_CLICK_PRIZE = 100;
export const CONTEST_VIEW_PRIZE = 50;

export type ContestStatus = "upcoming" | "live" | "ended";

export const contestStatus = (now: Date = new Date()): ContestStatus => {
  const t = now.getTime();
  if (t < new Date(CONTEST_START).getTime()) return "upcoming";
  if (t < new Date(CONTEST_END).getTime()) return "live";
  return "ended";
};

// True while the contest is running (scoring window).
export const isContestLive = (now: Date = new Date()): boolean =>
  contestStatus(now) === "live";

// True while the announcement popup should be shown: from the pre-announcement
// date through the end of the contest.
export const isContestAnnouncementActive = (
  now: Date = new Date(),
): boolean => {
  const t = now.getTime();
  return (
    t >= new Date(CONTEST_ANNOUNCE_START).getTime() &&
    t < new Date(CONTEST_END).getTime()
  );
};

// Whole days remaining in the contest (0 once it has ended).
export const contestDaysLeft = (now: Date = new Date()): number => {
  const ms = new Date(CONTEST_END).getTime() - now.getTime();
  return ms > 0 ? Math.ceil(ms / 86400000) : 0;
};
