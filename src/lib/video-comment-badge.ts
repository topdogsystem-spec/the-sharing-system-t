// Pure helpers behind the admin "new comment" badge on the Admin / Videos menu
// items. The badge alerts an admin that ANOTHER admin left an Admin Comment on
// a member video, and clears once that admin has opened the Videos tab.

export type AdminCommentRow = {
  admin_user_id: string;
  updated_at: string;
};

/**
 * Count Admin Comments left by other admins after `seenAt`.
 * - The caller's own comments never count.
 * - `seenAt` null means this admin has never opened the Videos tab, so every
 *   other admin's comment counts.
 */
export function countUnseenComments(
  rows: AdminCommentRow[],
  callerUserId: string,
  seenAt: string | null,
): number {
  const seenMs = seenAt ? Date.parse(seenAt) : null;
  let count = 0;
  for (const row of rows) {
    if (row.admin_user_id === callerUserId) continue;
    if (seenMs === null || Date.parse(row.updated_at) > seenMs) count += 1;
  }
  return count;
}
