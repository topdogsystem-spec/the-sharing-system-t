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
  is_draft: boolean;
};

// Fetch all announcements for the signed-in member, newest first, with the
// ids the member has already read so the client can derive unread state.
// Excludes announcements the member has dismissed. Capped at 20 most-recent.
export async function getAnnouncementsForUser(
  supabase: SupabaseClient<Database>,
): Promise<{
  announcements: Announcement[];
  readIds: string[];
}> {
  // Fetch the 20 most recent announcements and the user's read + dismissed
  // ids in parallel, then filter out dismissed ones in memory.
  const [
    { data: announcements, error: annErr },
    { data: reads, error: readErr },
    { data: dismissals, error: disErr },
  ] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, created_at, is_draft")
      .eq("is_draft", false)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("announcement_reads")
      .select("announcement_id")
      .order("read_at", { ascending: false }),
    supabase.from("announcement_dismissals").select("announcement_id"),
  ]);

  if (annErr) throw annErr;
  if (readErr) throw readErr;
  if (disErr) throw disErr;

  const dismissedIds = new Set(
    (dismissals ?? []).map((d) => d.announcement_id as string),
  );
  const visible = (announcements ?? []).filter(
    (a) => !dismissedIds.has(a.id as string),
  );

  return {
    announcements: visible as Announcement[],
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

// Dismiss (hide) a single announcement for the signed-in member. RLS scopes
// the insert to the caller (auth.uid() = user_id). This removes it from the
// member's notification center without deleting it for other users.
export async function dismissAnnouncementForUser(
  supabase: SupabaseClient<Database>,
  userId: string,
  announcementId: string,
): Promise<void> {
  const { error } = await supabase
    .from("announcement_dismissals")
    .insert({ announcement_id: announcementId, user_id: userId });
  if (error) {
    if ((error as { code?: string }).code !== "23505") throw error;
  }
}

// Admin: create a new announcement. Caller must already be verified as admin.
// When isDraft is true the row is saved but hidden from members until published.
export async function createAnnouncementAdmin(
  admin: SupabaseClient<Database>,
  title: string,
  body: string,
  isDraft: boolean,
): Promise<Announcement> {
  const { data, error } = await admin
    .from("announcements")
    .insert({ title: title.trim(), body: body.trim(), is_draft: isDraft })
    .select("id, title, body, created_at, is_draft")
    .single();
  if (error) throw error;
  return data as Announcement;
}

// Admin: update an existing announcement. Caller must already be verified as
// admin. Only title and body are editable.
export async function updateAnnouncementAdmin(
  admin: SupabaseClient<Database>,
  announcementId: string,
  title: string,
  body: string,
): Promise<Announcement> {
  const { data, error } = await admin
    .from("announcements")
    .update({
      title: title.trim(),
      body: body.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", announcementId)
    .select("id, title, body, created_at, is_draft")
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

// Admin: list all announcements (newest first) for the management table, along
// with a per-announcement count of unique members who have opened it.
// announcement_reads has a PRIMARY KEY of (announcement_id, user_id), so one
// row per announcement equals one unique viewer. Caller must already be
// verified as admin.
export async function listAllAnnouncementsAdmin(
  admin: SupabaseClient<Database>,
): Promise<{
  announcements: Announcement[];
  viewCounts: Record<string, number>;
}> {
  const [{ data, error }, { data: reads, error: readErr }] = await Promise.all([
    admin
      .from("announcements")
      .select("id, title, body, created_at, is_draft")
      .order("created_at", { ascending: false }),
    admin.from("announcement_reads").select("announcement_id"),
  ]);
  if (error) throw error;
  if (readErr) throw readErr;

  const viewCounts: Record<string, number> = {};
  for (const row of reads ?? []) {
    const id = row.announcement_id as string;
    viewCounts[id] = (viewCounts[id] ?? 0) + 1;
  }

  return {
    announcements: (data ?? []) as Announcement[],
    viewCounts,
  };
}

// Admin: publish a draft announcement (flip is_draft to false) so it becomes
// visible to members. Caller must already be verified as admin.
export async function publishAnnouncementAdmin(
  admin: SupabaseClient<Database>,
  announcementId: string,
): Promise<Announcement> {
  const { data, error } = await admin
    .from("announcements")
    .update({ is_draft: false, updated_at: new Date().toISOString() })
    .eq("id", announcementId)
    .select("id, title, body, created_at, is_draft")
    .single();
  if (error) throw error;
  return data as Announcement;
}
