// Client-safe counting rule for the admin "a member replied" badge.
//
// A member follow-up is stored in support_replies with author_role = 'user'.
// The ticket's status does NOT change for it (it stays "assigned", or reopens
// from "resolved" to "assigned"), so the status-based "new tickets" count never
// moves — this count is what raises the blue number badge on the Admin menu,
// the Support tab, and the ticket row.
//
// A reply stops counting once the viewing admin has opened that ticket, which
// is recorded per admin in support_reply_reads (keyed by reply_id + user_id).
// So one admin opening a ticket never clears another admin's badge.

export type MemberReplyRef = { id: string; ticket_id: string };

/** Member replies per ticket that the viewer has not opened yet. */
export function countUnreadMemberReplies(
  replies: MemberReplyRef[],
  readReplyIds: Iterable<string>,
): Map<string, number> {
  const read = new Set(readReplyIds);
  const counts = new Map<string, number>();
  for (const reply of replies) {
    if (read.has(reply.id)) continue;
    counts.set(reply.ticket_id, (counts.get(reply.ticket_id) ?? 0) + 1);
  }
  return counts;
}

/** Total member replies waiting to be opened, across every ticket. */
export function totalUnreadMemberReplies(counts: Map<string, number>): number {
  let total = 0;
  for (const n of counts.values()) total += n;
  return total;
}
