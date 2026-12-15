// Client-safe helpers for ordering support tickets by their most recent
// activity. A ticket's "activity" is the latest of: when it was created, when
// it was last updated, and when its newest reply was posted — so a member
// follow-up lifts the ticket back to the top of the admin list instead of
// leaving it buried under newer-but-quieter tickets.

/** Latest of the given ISO timestamps, ignoring empty/invalid values.
 *  Returns an ISO string (epoch when nothing usable was supplied). */
export function latestActivityAt(
  ...timestamps: (string | null | undefined)[]
): string {
  let best = 0;
  for (const ts of timestamps) {
    if (!ts) continue;
    const t = new Date(ts).getTime();
    if (Number.isFinite(t) && t > best) best = t;
  }
  return new Date(best).toISOString();
}

/** Newest activity first. */
export function byLatestActivity<T extends { lastActivityAt: string }>(
  a: T,
  b: T,
): number {
  return (
    new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime()
  );
}
