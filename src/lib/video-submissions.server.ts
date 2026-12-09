// Server-only helpers for the member video submission system.
//
// Members submit their own pet/experience videos (YouTube link or file upload)
// for admin review. Admins approve/reject, download uploaded files via signed
// URLs, and delete submissions + their stored files. Member reads/writes go
// through the caller-scoped client (context.supabase, RLS-enforced); admin
// writes go through supabaseAdmin after the calling server fn verifies
// has_role('admin').

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type SubmissionStatus = "pending" | "approved" | "rejected";
export type SubmissionSourceType = "youtube" | "upload";

export type VideoSubmission = {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  sourceType: SubmissionSourceType;
  youtubeId: string | null;
  storagePath: string | null;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  status: SubmissionStatus;
  adminNotes: string | null;
  userNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined submitter profile (admin view).
  submitterName?: string | null;
  submitterEmail?: string | null;
  // Joined reviewer profile (admin view) — name of the admin who
  // approved or rejected this submission.
  reviewerName?: string | null;
  // Whether the submitter has a signed Video Release Form on file
  // (admin view) — powers the "Signed release" badge.
  hasSignedRelease?: boolean;
};

/** Admin: count of submissions still awaiting review. */
export async function countPendingSubmissions(
  admin: SupabaseClient<Database>,
): Promise<number> {
  const { count, error } = await admin
    .from("video_submissions")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) throw error;
  return count ?? 0;
}

const BUCKET = "video-submissions";

/** Extract a YouTube video id from a wide variety of URL/forms. */
export function parseYouTubeId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  // Bare 11-char id.
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = raw.match(p);
    if (m) return m[1];
  }
  return null;
}

/** Verify the calling user is an admin or super admin. Throws if not. */
export async function requireAdminRole(
  admin: SupabaseClient<Database>,
  userId: string,
): Promise<void> {
  const { data: isAdmin } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  const { data: isSuperAdmin } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "super_admin",
  });
  if (!isAdmin && !isSuperAdmin) {
    throw new Error("Forbidden: admin access required");
  }
}

/** List a member's own submissions (newest first).
 *  Always scoped to the caller's user_id — even admins see only their own
 *  submissions on the member-facing page (the admin "manage all" view goes
 *  through listAllSubmissionsAdmin + supabaseAdmin). */
export async function listMySubmissions(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<VideoSubmission[]> {
  const { data, error } = await supabase
    .from("video_submissions")
    .select(
      "id, user_id, title, description, source_type, youtube_id, storage_path, file_name, file_size, mime_type, status, admin_notes, user_notes, reviewed_by, reviewed_at, created_at, updated_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToSubmission);
}

/** Admin: list all submissions, optionally filtered by status. */
export async function listAllSubmissionsAdmin(
  admin: SupabaseClient<Database>,
  status?: SubmissionStatus,
): Promise<VideoSubmission[]> {
  let query = admin
    .from("video_submissions")
    .select(
      "id, user_id, title, description, source_type, youtube_id, storage_path, file_name, file_size, mime_type, status, admin_notes, user_notes, reviewed_by, reviewed_at, created_at, updated_at",
    );
  if (status) query = query.eq("status", status);
  const { data, error } = await query.order("created_at", {
    ascending: false,
  });
  if (error) throw error;

  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];

  // Join submitter + reviewer names from profiles via admin client.
  // Collect both submitter (user_id) and reviewer (reviewed_by) ids so a
  // single profiles query resolves both.
  const idSet = new Set<string>();
  for (const r of rows) {
    if (r.user_id) idSet.add(r.user_id as string);
    if (r.reviewed_by) idSet.add(r.reviewed_by as string);
  }
  const profileIds = Array.from(idSet);
  const profileMap = new Map<string, string>();
  if (profileIds.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, first_name, last_name")
      .in("id", profileIds);
    for (const p of profiles ?? []) {
      const name = [p.first_name, p.last_name].filter(Boolean).join(" ");
      profileMap.set(p.id as string, name || "Unknown");
    }
  }

  // Which submitters have a signed Video Release Form on file (any signed
  // row in release_form_shares owned by that user — share-token or direct).
  const submitterIds = Array.from(
    new Set(rows.map((r) => r.user_id).filter(Boolean) as string[]),
  );
  const signedReleaseUserIds = new Set<string>();
  if (submitterIds.length > 0) {
    const { data: signedRows } = await admin
      .from("release_form_shares")
      .select("user_id")
      .eq("signed", true)
      .in("user_id", submitterIds);
    for (const sr of (signedRows ?? []) as { user_id: string }[]) {
      signedReleaseUserIds.add(sr.user_id);
    }
  }

  return rows.map((r) => {
    const sub = rowToSubmission(r);
    sub.submitterName = profileMap.get(r.user_id) ?? "Unknown";
    sub.reviewerName = r.reviewed_by
      ? (profileMap.get(r.reviewed_by) ?? "Unknown admin")
      : null;
    sub.hasSignedRelease = signedReleaseUserIds.has(r.user_id);
    return sub;
  });
}

/** Create a submission row (YouTube link or upload). */
export async function createSubmission(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: {
    title: string;
    description?: string;
    sourceType: SubmissionSourceType;
    youtubeId?: string | null;
    storagePath?: string | null;
    fileName?: string | null;
    fileSize?: number | null;
    mimeType?: string | null;
  },
): Promise<VideoSubmission> {
  const { data, error } = await supabase
    .from("video_submissions")
    .insert({
      user_id: userId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      source_type: input.sourceType,
      youtube_id: input.youtubeId ?? null,
      storage_path: input.storagePath ?? null,
      file_name: input.fileName ?? null,
      file_size: input.fileSize ?? null,
      mime_type: input.mimeType ?? null,
      status: "pending",
    })
    .select(
      "id, user_id, title, description, source_type, youtube_id, storage_path, file_name, file_size, mime_type, status, admin_notes, user_notes, reviewed_by, reviewed_at, created_at, updated_at",
    )
    .single();
  if (error) throw error;
  return rowToSubmission(data);
}

/** Admin: set a submission's status (approve/reject) with optional notes.
 *  `adminNotes` stays internal (admin-only); `userNotes` is the message the
 *  member sees about the status of their video. */
export async function setSubmissionStatusAdmin(
  admin: SupabaseClient<Database>,
  adminUserId: string,
  submissionId: string,
  status: SubmissionStatus,
  adminNotes?: string,
  userNotes?: string,
): Promise<VideoSubmission> {
  const { data, error } = await admin
    .from("video_submissions")
    .update({
      status,
      admin_notes: adminNotes?.trim() || null,
      user_notes: userNotes?.trim() || null,
      reviewed_by: adminUserId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", submissionId)
    .select(
      "id, user_id, title, description, source_type, youtube_id, storage_path, file_name, file_size, mime_type, status, admin_notes, user_notes, reviewed_by, reviewed_at, created_at, updated_at",
    )
    .single();
  if (error) throw error;
  return rowToSubmission(data);
}

/** Admin: update just the notes on a submission (without changing status).
 *  Lets admins correct typos in the internal admin note or the member-facing
 *  note at any time — not just during approve/reject.
 *
 *  Partial update: a note argument of `undefined` means "leave this field
 *  untouched", so saving one note type never clobbers the other with a stale
 *  null. Only `string` or `null` (explicitly provided) writes to that column. */
export async function updateSubmissionNotesAdmin(
  admin: SupabaseClient<Database>,
  submissionId: string,
  adminNotes: string | null | undefined,
  userNotes: string | null | undefined,
): Promise<VideoSubmission> {
  type Update = Database["public"]["Tables"]["video_submissions"]["Update"];
  const update: Update = {};
  if (adminNotes !== undefined)
    update.admin_notes = (adminNotes ?? "").trim() || null;
  if (userNotes !== undefined)
    update.user_notes = (userNotes ?? "").trim() || null;

  const columns =
    "id, user_id, title, description, source_type, youtube_id, storage_path, file_name, file_size, mime_type, status, admin_notes, user_notes, reviewed_by, reviewed_at, created_at, updated_at";

  if (Object.keys(update).length === 0) {
    // Nothing to change — return the current row unchanged.
    const { data: cur, error: curErr } = await admin
      .from("video_submissions")
      .select(columns)
      .eq("id", submissionId)
      .single();
    if (curErr) throw curErr;
    return rowToSubmission(cur);
  }

  const { data, error } = await admin
    .from("video_submissions")
    .update(update)
    .eq("id", submissionId)
    .select(columns)
    .single();
  if (error) throw error;
  return rowToSubmission(data);
}

/** Admin: generate a short-lived signed download URL for an uploaded file. */
export async function getSubmissionDownloadUrlAdmin(
  admin: SupabaseClient<Database>,
  submissionId: string,
): Promise<{ url: string; fileName: string } | null> {
  const { data: row, error } = await admin
    .from("video_submissions")
    .select("storage_path, file_name")
    .eq("id", submissionId)
    .maybeSingle();
  if (error) throw error;
  if (!row || !row.storage_path) return null;

  const { data, error: urlErr } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(row.storage_path as string, 300, {
      download: (row.file_name as string) || "video",
    });
  if (urlErr) throw urlErr;
  if (!data?.signedUrl) return null;
  return {
    url: data.signedUrl,
    fileName: (row.file_name as string) || "video",
  };
}

/** Admin: delete a submission and its uploaded file from storage. */
export async function deleteSubmissionAdmin(
  admin: SupabaseClient<Database>,
  submissionId: string,
): Promise<void> {
  const { data: row, error: fetchErr } = await admin
    .from("video_submissions")
    .select("storage_path")
    .eq("id", submissionId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!row) return; // already gone

  // Best-effort storage cleanup.
  if (row.storage_path) {
    const { error: storageErr } = await admin.storage
      .from(BUCKET)
      .remove([row.storage_path as string]);
    if (storageErr) {
      // eslint-disable-next-line no-console
      console.warn("Failed to delete submission file:", storageErr.message);
    }
  }

  const { error: delErr } = await admin
    .from("video_submissions")
    .delete()
    .eq("id", submissionId);
  if (delErr) throw delErr;
}

/** Member: delete their own pending submission + its file. */
export async function deleteMySubmission(
  supabase: SupabaseClient<Database>,
  submissionId: string,
): Promise<void> {
  const { data: row, error: fetchErr } = await supabase
    .from("video_submissions")
    .select("storage_path, status")
    .eq("id", submissionId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!row) return;

  if (row.storage_path) {
    const { error: storageErr } = await supabase.storage
      .from(BUCKET)
      .remove([row.storage_path as string]);
    if (storageErr) {
      // eslint-disable-next-line no-console
      console.warn("Failed to delete submission file:", storageErr.message);
    }
  }

  const { error: delErr } = await supabase
    .from("video_submissions")
    .delete()
    .eq("id", submissionId);
  if (delErr) throw delErr;
}

function rowToSubmission(r: any): VideoSubmission {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    description: r.description,
    sourceType: r.source_type,
    youtubeId: r.youtube_id,
    storagePath: r.storage_path,
    fileName: r.file_name,
    fileSize: r.file_size,
    mimeType: r.mime_type,
    status: r.status,
    adminNotes: r.admin_notes,
    userNotes: r.user_notes,
    reviewedBy: r.reviewed_by,
    reviewedAt: r.reviewed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
