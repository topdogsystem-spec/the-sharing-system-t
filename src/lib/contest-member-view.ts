// Client-safe view of the Holiday Sharing Contest leaderboard for the member-facing
// card on the home page. Members see the ranked NAMES only — never the click or
// page-view counts, and never another member's email — so the mapping that
// strips those fields lives here, in a pure module that is easy to test.

import type { ContestStatus } from "./contest-config";

export type MemberContestLeaderboard = {
  status: ContestStatus;
  daysLeft: number;
  clickLeaders: { name: string }[];
  viewLeaders: { name: string }[];
};

type RankedRow = {
  name: string;
  clicks?: number;
  views?: number;
  email?: string | null;
};

/**
 * Reduce the full (admin) leaderboard to the member-safe shape: names only.
 * Every extra field on the incoming rows — counts, emails, user ids — is
 * dropped, so nothing sensitive can leak through the member endpoint.
 */
export function toMemberLeaderboard(board: {
  status: ContestStatus;
  daysLeft: number;
  clickLeaders: RankedRow[];
  viewLeaders: RankedRow[];
}): MemberContestLeaderboard {
  const names = (rows: RankedRow[]) => rows.map((r) => ({ name: r.name }));
  return {
    status: board.status,
    daysLeft: board.daysLeft,
    clickLeaders: names(board.clickLeaders),
    viewLeaders: names(board.viewLeaders),
  };
}
