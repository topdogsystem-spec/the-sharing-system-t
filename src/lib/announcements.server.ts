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

// Extract storage object paths for images hosted in the "announcements"
// bucket from an announcement body's HTML. Returns paths suitable for
// supabase.storage.from("announcements").remove([...]).
export function extractAnnouncementImagePaths(html: string): string[] {
  const paths: string[] = [];
  try {
    const matches = Array.from(html.matchAll(/<img[^>]+src="([^"]+)"/gi));
    for (const m of matches) {
      const url = m[1];
      // Only handle objects in our announcements bucket.
      const marker = "/storage/v1/object/public/announcements/";
      const idx = url.indexOf(marker);
      if (idx === -1) continue;
      const path = decodeURIComponent(url.slice(idx + marker.length));
      if (path) paths.push(path);
    }
  } catch {
    // ignore parse errors
  }
  return paths;
}

// Admin: delete an announcement and any graphics it references from storage.
// Caller must already be verified as admin.
export async function deleteAnnouncementAdmin(
  admin: SupabaseClient<Database>,
  announcementId: string,
): Promise<void> {
  // Fetch the body first so we can clean up its uploaded images.
  const { data: row, error: fetchErr } = await admin
    .from("announcements")
    .select("body")
    .eq("id", announcementId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!row) return; // already gone — treat as success

  // Delete referenced storage objects (best-effort).
  const imagePaths = extractAnnouncementImagePaths(row.body as string);
  if (imagePaths.length > 0) {
    const { error: storageErr } = await admin.storage
      .from("announcements")
      .remove(imagePaths);
    if (storageErr) {
      // Don't block the row delete if a storage file is already gone.
      // eslint-disable-next-line no-console
      console.warn("Failed to delete announcement images:", storageErr.message);
    }
  }

  // Delete the announcement row (cascades to announcement_reads).
  const { error: delErr } = await admin
    .from("announcements")
    .delete()
    .eq("id", announcementId);
  if (delErr) throw delErr;
}

// Admin: list all announcements (newest first) for the management table.
// Caller must already be verified as admin.
export async function listAllAnnouncementsAdmin(
  admin: SupabaseClient<Database>,
): Promise<Announcement[]> {
  const { data, error } = await admin
    .from("announcements")
    .select("id, title, body, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Announcement[];
}
