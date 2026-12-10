// Server-only helpers for the member video submission system.
//
// Members submit their own pet/experience videos (YouTube link or file upload)
// for admin review. Admins approve/reject, download uploaded files via signed
// URLs, and delete submissions + their stored files. Member reads/writes go
// through the caller-scoped client (context.supabase, RLS-enforced); admin
// writes go through supabaseAdmin after the calling server fn verifies
// has_role('admin').
//
// Admin Comments are private per admin: each admin's note lives in
// video_submission_admin_notes keyed by (submission, admin). Every admin can
// read all of them, but only the author can edit their own.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type SubmissionStatus = "pending" | "approved" | "rejected";
export type SubmissionSourceType = "youtube" | "upload";

export type AdminNoteEntry = {
  adminUserId: string;
  adminName: string;
  note: string;
  updatedAt: string;
};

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
  // Admin view: the calling admin's own private Admin Comments (or null).
  myAdminNote?: string | null;
  // Admin view: every admin's Admin Comments on this submission.
  adminNoteEntries?: AdminNoteEntry[];
};

const BUCKET = "video-submissions";

// Deliberately excludes the legacy admin_notes column: internal comments are
// never returned to members. Admin Comments now live in
// video_submission_admin_notes.
const SUBMISSION_COLUMNS =
  "id, user_id, title, description, source_type, youtube_id, storage_path, file_name, file_size, mime_type, status, user_notes, reviewed_by, reviewed_at, created_at, updated_at";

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
    .select(SUBMISSION_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToSubmission);
}

/** Admin: list all submissions, optionally filtered by status.
 *  `callerUserId` is the signed-in admin; their own Admin Comments are
 *  returned as `myAdminNote`, and everyone's as `adminNoteEntries`. */
export async function listAllSubmissionsAdmin(
  admin: SupabaseClient<Database>,
  callerUserId: string,
  status?: SubmissionStatus,
): Promise<VideoSubmission[]> {
  let query = admin.from("video_submissions").select(SUBMISSION_COLUMNS);
  if (status) query = query.eq("status", status);
  const { data, error } = await query.order("created_at", {
    ascending: false,
  });
  if (error) throw error;

  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];

  // Admin Comments for every listed submission.
  const { data: noteRows, error: noteErr } = await admin
    .from("video_submission_admin_notes")
    .select("submission_id, admin_user_id, note, updated_at")
    .in(
      "submission_id",
      rows.map((r) => r.id as string),
    )
    .order("updated_at", { ascending: true });
  if (noteErr) throw noteErr;
  const notes = (noteRows ?? []) as {
    submission_id: string;
    admin_user_id: string;
    note: string;
    updated_at: string;
  }[];

  // Join submitter, reviewer, and note-author names from profiles.
  const idSet = new Set<string>();
  for (const r of rows) {
    if (r.user_id) idSet.add(r.user_id as string);
    if (r.reviewed_by) idSet.add(r.reviewed_by as string);
  }
  for (const n of notes) idSet.add(n.admin_user_id);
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

  const entriesBySubmission = new Map<string, AdminNoteEntry[]>();
  const myNoteBySubmission = new Map<string, string>();
  for (const n of notes) {
    const list = entriesBySubmission.get(n.submission_id) ?? [];
    list.push({
      adminUserId: n.admin_user_id,
      adminName: profileMap.get(n.admin_user_id) ?? "Unknown admin",
      note: n.note,
      updatedAt: n.updated_at,
    });
    entriesBySubmission.set(n.submission_id, list);
    if (n.admin_user_id === callerUserId) {
      myNoteBySubmission.set(n.submission_id, n.note);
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
    sub.myAdminNote = myNoteBySubmission.get(r.id) ?? null;
    sub.adminNoteEntries = entriesBySubmission.get(r.id) ?? [];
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
    .select(SUBMISSION_COLUMNS)
    .single();
  if (error) throw error;
  return rowToSubmission(data);
}

/** Save (or clear, when blank) one admin's private Admin Comments. */
async function saveAdminNote(
  admin: SupabaseClient<Database>,
  adminUserId: string,
  submissionId: string,
  note: string | null,
): Promise<void> {
  const trimmed = (note ?? "").trim();
  if (!trimmed) {
    const { error } = await admin
      .from("video_submission_admin_notes")
      .delete()
      .eq("submission_id", submissionId)
      .eq("admin_user_id", adminUserId);
    if (error) throw error;
    return;
  }
  const { error } = await admin.from("video_submission_admin_notes").upsert(
    {
      submission_id: submissionId,
      admin_user_id: adminUserId,
      note: trimmed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "submission_id,admin_user_id" },
  );
  if (error) throw error;
}

/** Admin: set a submission's status (approve/reject) with optional notes.
 *  `adminNotes` is the caller's private Admin Comments (skipped when
 *  undefined so an empty approve form never wipes an existing note).
 *  `userNotes` is the message the member sees about their video. */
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
      user_notes: userNotes?.trim() || null,
      reviewed_by: adminUserId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", submissionId)
    .select(SUBMISSION_COLUMNS)
    .single();
  if (error) throw error;
  if (adminNotes !== undefined) {
    await saveAdminNote(admin, adminUserId, submissionId, adminNotes);
  }
  return rowToSubmission(data);
}

/** Admin: update notes without changing status.
 *  - `adminNotes` writes the caller's own private Admin Comments only.
 *  - `userNotes` writes the member-facing note.
 *  A value of `undefined` leaves that field untouched. */
export async function updateSubmissionNotesAdmin(
  admin: SupabaseClient<Database>,
  adminUserId: string,
  submissionId: string,
  adminNotes: string | null | undefined,
  userNotes: string | null | undefined,
): Promise<VideoSubmission> {
  if (adminNotes !== undefined) {
    await saveAdminNote(admin, adminUserId, submissionId, adminNotes);
  }
  if (userNotes !== undefined) {
    type Update = Database["public"]["Tables"]["video_submissions"]["Update"];
    const update: Update = {
      user_notes: (userNotes ?? "").trim() || null,
    };
    const { error } = await admin
      .from("video_submissions")
      .update(update)
      .eq("id", submissionId);
    if (error) throw error;
  }

  const { data, error } = await admin
    .from("video_submissions")
    .select(SUBMISSION_COLUMNS)
    .eq("id", submissionId)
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
    userNotes: r.user_notes,
    reviewedBy: r.reviewed_by,
    reviewedAt: r.reviewed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
