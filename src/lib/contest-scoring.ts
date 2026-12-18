// Pure scoring rules for the Holiday Sharing Contest leaderboard. Client-safe (no
// server-only imports) so the rules can be unit tested and reused.
//
// The contest counts ENGAGEMENT, not raw traffic: each prospect (identified by
// the anonymous visitor id the share pages already store in localStorage)
// contributes at most ONE page view and at most ONE click (Learn More or Shop
// Now) to a member's contest totals — their first one inside the contest
// window. Repeat views of the same page, scrolling through several videos in a
// bundle, and clicking both buttons all still count in full on the member's own
// "Videos Sent" stats; they just don't stack up on the contest scoreboard.

export type ContestEventRow = {
  user_id: string;
  visitor_id: string | null;
  event_type: string;
};

export type ContestScore = {
  clicks: number;
  views: number;
};

const CLICK_EVENT_TYPES = new Set(["learn_more", "buy_click"]);

/**
 * Score contest events, counting at most one view and one click per
 * (member, prospect) pair. Rows are expected to be pre-filtered to the contest
 * window; members outside `eligibleUserIds` (non-Share-Plus) are ignored.
 *
 * Events without a visitor id can't be attributed to a prospect, so each one
 * counts on its own rather than being silently dropped.
 */
export function scoreContestEvents(
  rows: ContestEventRow[],
  eligibleUserIds: Set<string>,
): Map<string, ContestScore> {
  const scores = new Map<string, ContestScore>();
  const seenViews = new Map<string, Set<string>>();
  const seenClicks = new Map<string, Set<string>>();

  rows.forEach((row, index) => {
    if (!eligibleUserIds.has(row.user_id)) return;

    const isView = row.event_type === "view";
    const isClick = CLICK_EVENT_TYPES.has(row.event_type);
    if (!isView && !isClick) return; // completions don't score

    const seen = isView ? seenViews : seenClicks;
    const bucket = seen.get(row.user_id) ?? new Set<string>();
    const prospectKey = row.visitor_id || `unattributed:${index}`;
    if (bucket.has(prospectKey)) return; // already scored this prospect
    bucket.add(prospectKey);
    seen.set(row.user_id, bucket);

    const score = scores.get(row.user_id) ?? { clicks: 0, views: 0 };
    if (isView) score.views += 1;
    else score.clicks += 1;
    scores.set(row.user_id, score);
  });

  return scores;
}
