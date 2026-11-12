// Server-only helpers for the announcements/notification system.
//
// Reads use the caller-scoped client (context.supabase, RLS-enforced) so members
// only ever see announcements and their own read rows. Admin writes go through
// supabaseAdmin after the calling server function has verified has_role('admin').

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type Announcement = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};

// Fetch all announcements for the signed-in member, newest first, with the
// ids the member has already read so the client can derive unread state.
export async function getAnnouncementsForUser(
  supabase: SupabaseClient<Database>,
): Promise<{ announcements: Announcement[]; readIds: string[] }> {
  const [
    { data: announcements, error: annErr },
    { data: reads, error: readErr },
  ] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("announcement_reads")
      .select("announcement_id")
      .order("read_at", { ascending: false }),
  ]);

  if (annErr) throw annErr;
  if (readErr) throw readErr;

  return {
    announcements: (announcements ?? []) as Announcement[],
    readIds: (reads ?? []).map((r) => r.announcement_id as string),
  };
}

// Mark a single announcement as read for the signed-in member. RLS scopes the
// insert to the caller (auth.uid() = user_id); the user_id must be supplied
// on the row because the typed insert requires it.
export async function markReadForUser(
  supabase: SupabaseClient<Database>,
  userId: string,
  announcementId: string,
): Promise<void> {
  const { error } = await supabase
    .from("announcement_reads")
    .insert({ announcement_id: announcementId, user_id: userId });
  if (error) {
    // 23505 = unique violation — already marked read. Swallow it.
    if ((error as { code?: string }).code !== "23505") throw error;
  }
}

// Admin: create a new announcement. Caller must already be verified as admin.
export async function createAnnouncementAdmin(
  admin: SupabaseClient<Database>,
  title: string,
  body: string,
): Promise<Announcement> {
  const { data, error } = await admin
    .from("announcements")
    .insert({ title: title.trim(), body: body.trim() })
    .select("id, title, body, created_at")
    .single();
  if (error) throw error;
  return data as Announcement;
}
