// Which share links count in Videos Sent.
//
// A send the member answered "No thanks" to — they did not want the person
// saved as a contact — is stored with `tracked = false`. The link keeps working
// for whoever received it, but it must leave no record in Videos Sent: not as a
// row, and not in any of the totals built from its events.
//
// Kept pure and client-safe so the rule is testable on its own.

export type TrackableShareRow = {
  token: string;
  /** False when the member declined to save the recipient as a contact. */
  tracked?: boolean | null;
};

/** Only the sends the member chose to track. Legacy rows (no flag) count. */
export function trackedSharesOnly<T extends TrackableShareRow>(rows: T[]): T[] {
  return rows.filter((row) => row.tracked !== false);
}

/** Every token that is still visible in Videos Sent. */
export function trackedTokenSet(
  tokens: TrackableShareRow[],
  bundles: TrackableShareRow[],
): Set<string> {
  return new Set<string>([
    ...tokens.map((t) => t.token),
    ...bundles.map((b) => b.token),
  ]);
}

/**
 * Drop the engagement events of untracked links, so a declined send cannot
 * inflate the page's view / click / completion totals either.
 */
export function eventsForTrackedShares<
  T extends { share_token: string | null },
>(events: T[], trackedTokens: Set<string>): T[] {
  return events.filter(
    (e) => !e.share_token || trackedTokens.has(e.share_token),
  );
}
