// Server-only helpers for the member video submission system.
//
// Members submit their own pet/experience videos (YouTube link or file upload)
// for admin review. Admins approve/reject, download uploaded files via signed
// URLs, and delete submissions + their stored files. Member reads/writes go
// through the caller-scoped client (context.supabase, RLS-enforced); admin
// writes go through supabaseAdmin after the calling server fn verifies
// has_role('admin').
//
// Admin Comments are per admin: each admin's comment lives in its own row
// keyed by (submission, admin), and only the author can edit it. Notes to
// Member are an append-only thread — every admin can send as many as they
// like, and members see all of them on their own submissions (without admin
// identities). Every admin can read both kinds.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  countUnseenComments,
  type AdminCommentRow,
} from "./video-comment-badge";

export type SubmissionStatus = "pending" | "approved" | "rejected";
export type SubmissionSourceType = "youtube" | "upload";

export type NoteEntry = {
  // Null on the member view, where admin identities are never exposed.
  adminUserId: string | null;
  adminName: string | null;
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
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  notesSeenAt: string | null;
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
  adminNoteEntries?: NoteEntry[];
  // Admin view: the calling admin's most recent Note to Member (or null).
  myMemberNote?: string | null;
  // Every Note to Member on this submission. Admin view includes the author;
  // member view has adminUserId/adminName set to null.
  memberNotes?: NoteEntry[];
};

const BUCKET = "video-submissions";

// Deliberately excludes the legacy admin_notes and user_notes columns: admin
// and member notes live in their own per-admin tables.
const SUBMISSION_COLUMNS =
  "id, user_id, title, description, source_type, youtube_id, storage_path, file_name, file_size, mime_type, status, reviewed_by, reviewed_at, created_at, updated_at, notes_seen_at";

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

/** Admin: number of Admin Comments left by OTHER admins since this admin last
 *  opened the Videos tab. Powers the comment badge on the Admin menu and the
 *  Videos submenu — it alerts the admin that someone else commented, then
 *  clears once they've looked. The admin's own comments never count. */
export async function countUnseenAdminComments(
  admin: SupabaseClient<Database>,
  callerUserId: string,
): Promise<number> {
  const { data: seenRow, error: seenErr } = await admin
    .from("video_admin_comment_seen")
    .select("seen_at")
    .eq("admin_user_id", callerUserId)
    .maybeSingle();
  if (seenErr) throw seenErr;

  const { data: notes, error } = await admin
    .from("video_submission_admin_notes")
    .select("admin_user_id, updated_at");
  if (error) throw error;

  return countUnseenComments(
    (notes ?? []) as AdminCommentRow[],
    callerUserId,
    (seenRow?.seen_at as string | undefined) ?? null,
  );
}

/** Admin: mark every other admin's Admin Comments as seen (now). Called when
 *  the admin opens the Videos tab, so the comment badge clears. */
export async function markAdminCommentsSeen(
  admin: SupabaseClient<Database>,
  callerUserId: string,
): Promise<void> {
  const { error } = await admin
    .from("video_admin_comment_seen")
    .upsert(
      { admin_user_id: callerUserId, seen_at: new Date().toISOString() },
      { onConflict: "admin_user_id" },
    );
  if (error) throw error;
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
 *  through listAllSubmissionsAdmin + supabaseAdmin). Each submission carries
 *  every Note to Member, without admin identities. */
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
  const subs = (data ?? []).map(rowToSubmission);
  if (subs.length === 0) return subs;

  const { data: noteRows, error: noteErr } = await supabase
    .from("video_submission_member_notes")
    .select("submission_id, note, updated_at")
    .in(
      "submission_id",
      subs.map((s) => s.id),
    )
    .order("updated_at", { ascending: true });
  if (noteErr) throw noteErr;

  const bySubmission = new Map<string, NoteEntry[]>();
  for (const n of (noteRows ?? []) as any[]) {
    const list = bySubmission.get(n.submission_id as string) ?? [];
    list.push({
      adminUserId: null,
      adminName: null,
      note: n.note as string,
      updatedAt: n.updated_at as string,
    });
    bySubmission.set(n.submission_id as string, list);
  }
  for (const s of subs) {
    s.memberNotes = bySubmission.get(s.id) ?? [];
  }
  return subs;
}

/** Admin: list all submissions, optionally filtered by status.
 *  `callerUserId` is the signed-in admin; their own Admin Comments and Note
 *  to Member are returned as `myAdminNote` / `myMemberNote`, and everyone's
 *  as `adminNoteEntries` / `memberNotes`. */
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
  const ids = rows.map((r) => r.id as string);

  // Admin Comments and Notes to Member for every listed submission.
  const [adminNoteRes, memberNoteRes] = await Promise.all([
    admin
      .from("video_submission_admin_notes")
      .select("submission_id, admin_user_id, note, updated_at")
      .in("submission_id", ids)
      .order("updated_at", { ascending: true }),
    admin
      .from("video_submission_member_notes")
      .select("submission_id, admin_user_id, note, updated_at")
      .in("submission_id", ids)
      .order("updated_at", { ascending: true }),
  ]);
  if (adminNoteRes.error) throw adminNoteRes.error;
  if (memberNoteRes.error) throw memberNoteRes.error;
  const notes = (adminNoteRes.data ?? []) as NoteRow[];
  const memberNotes = (memberNoteRes.data ?? []) as NoteRow[];

  // Join submitter, reviewer, and note-author names from profiles.
  const idSet = new Set<string>();
  for (const r of rows) {
    if (r.user_id) idSet.add(r.user_id as string);
    if (r.reviewed_by) idSet.add(r.reviewed_by as string);
  }
  for (const n of notes) idSet.add(n.admin_user_id);
  for (const n of memberNotes) idSet.add(n.admin_user_id);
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

  const adminEntriesBySubmission = new Map<string, NoteEntry[]>();
  const myAdminNoteBySubmission = new Map<string, string>();
  for (const n of notes) {
    const list = adminEntriesBySubmission.get(n.submission_id) ?? [];
    list.push({
      adminUserId: n.admin_user_id,
      adminName: profileMap.get(n.admin_user_id) ?? "Unknown admin",
      note: n.note,
      updatedAt: n.updated_at,
    });
    adminEntriesBySubmission.set(n.submission_id, list);
    if (n.admin_user_id === callerUserId) {
      myAdminNoteBySubmission.set(n.submission_id, n.note);
    }
  }

  const memberEntriesBySubmission = new Map<string, NoteEntry[]>();
  const myMemberNoteBySubmission = new Map<string, string>();
  for (const n of memberNotes) {
    const list = memberEntriesBySubmission.get(n.submission_id) ?? [];
    list.push({
      adminUserId: n.admin_user_id,
      adminName: profileMap.get(n.admin_user_id) ?? "Unknown admin",
      note: n.note,
      updatedAt: n.updated_at,
    });
    memberEntriesBySubmission.set(n.submission_id, list);
    if (n.admin_user_id === callerUserId) {
      myMemberNoteBySubmission.set(n.submission_id, n.note);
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
    sub.myAdminNote = myAdminNoteBySubmission.get(r.id) ?? null;
    sub.adminNoteEntries = adminEntriesBySubmission.get(r.id) ?? [];
    sub.myMemberNote = myMemberNoteBySubmission.get(r.id) ?? null;
    sub.memberNotes = memberEntriesBySubmission.get(r.id) ?? [];
    return sub;
  });
}

type NoteRow = {
  submission_id: string;
  admin_user_id: string;
  note: string;
  updated_at: string;
};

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

/** Append a new Note to Member from this admin. Notes to Member are an
 *  append-only thread: every send inserts a new row, so the member keeps each
 *  message and the admin can send another one straight away. A blank note is
 *  a no-op. */
async function addMemberNote(
  admin: SupabaseClient<Database>,
  adminUserId: string,
  submissionId: string,
  note: string | null | undefined,
): Promise<void> {
  const trimmed = (note ?? "").trim();
  if (!trimmed) return;
  const now = new Date().toISOString();
  const { error } = await admin.from("video_submission_member_notes").insert({
    submission_id: submissionId,
    admin_user_id: adminUserId,
    note: trimmed,
    created_at: now,
    updated_at: now,
  });
  if (error) throw error;
}

/** Admin: set a submission's status (approve/reject) with optional notes.
 *  `adminNotes` is the caller's private Admin Comments and `userNotes` is a
 *  Note to Member appended to the member's thread. Each is skipped when
 *  undefined so an empty approve form never touches an existing note. */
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
  if (userNotes !== undefined) {
    await addMemberNote(admin, adminUserId, submissionId, userNotes);
  }
  return rowToSubmission(data);
}

/** Admin: update notes without changing status.
 *  - `adminNotes` writes the caller's own private Admin Comments only.
 *  - `userNotes` appends a new Note to Member from the caller.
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
    await addMemberNote(admin, adminUserId, submissionId, userNotes);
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
    reviewedBy: r.reviewed_by,
    reviewedAt: r.reviewed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    notesSeenAt: r.notes_seen_at,
  };
}

/** Member: count submissions with admin notes the member hasn't seen yet. */
export async function countMyUnseenVideoNotes(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<number> {
  const { data: subs, error } = await supabase
    .from("video_submissions")
    .select("id, notes_seen_at")
    .eq("user_id", userId);
  if (error) throw error;
  if (!subs || subs.length === 0) return 0;

  const ids = subs.map((s) => s.id as string);
  const { data: notes, error: noteErr } = await supabase
    .from("video_submission_member_notes")
    .select("submission_id, updated_at")
    .in("submission_id", ids);
  if (noteErr) throw noteErr;

  const seenBySub = new Map<string, string | null>();
  for (const s of subs) {
    seenBySub.set(s.id as string, (s.notes_seen_at as string | null) ?? null);
  }

  const unseenSubs = new Set<string>();
  for (const n of (notes ?? []) as {
    submission_id: string;
    updated_at: string;
  }[]) {
    const seen = seenBySub.get(n.submission_id);
    if (
      seen === null ||
      seen === undefined ||
      new Date(n.updated_at) > new Date(seen)
    ) {
      unseenSubs.add(n.submission_id);
    }
  }
  return unseenSubs.size;
}

/** Member: mark all their submissions' admin notes as seen (now). */
export async function markMyVideoNotesSeen(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from("video_submissions")
    .update({ notes_seen_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) throw error;
}
