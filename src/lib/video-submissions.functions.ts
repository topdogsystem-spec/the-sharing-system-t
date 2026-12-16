// Server functions for the member video submission system.
// Thin wrappers over video-submissions.server.ts helpers.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  countMyUnseenVideoNotes,
  countPendingSubmissions,
  countUnseenAdminComments,
  createSubmission,
  deleteMySubmission,
  deleteSubmissionAdmin,
  getSubmissionDownloadUrlAdmin,
  listAllSubmissionsAdmin,
  listMySubmissions,
  markAdminCommentsSeen,
  markMyVideoNotesSeen,
  parseYouTubeId,
  requireAdminRole,
  setSubmissionStatusAdmin,
  updateSubmissionNotesAdmin,
  type SubmissionStatus,
  type VideoSubmission,
} from "@/lib/video-submissions.server";

/** List the signed-in member's own submissions (newest first). */
export const getMyVideoSubmissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return listMySubmissions(context.supabase, context.userId);
  });

/** Create a new submission (YouTube link or file upload). */
export const createVideoSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        title: z.string().trim().min(1).max(120),
        description: z.string().trim().max(1000).optional(),
        sourceType: z.enum(["youtube", "upload"]),
        youtubeId: z.string().max(2048).nullable().optional(),
        storagePath: z.string().max(500).nullable().optional(),
        fileName: z.string().max(255).nullable().optional(),
        fileSize: z.number().int().nonnegative().nullable().optional(),
        mimeType: z.string().max(100).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    if (data.sourceType === "youtube") {
      if (!data.youtubeId) throw new Error("A YouTube link is required.");
      const ytId = parseYouTubeId(data.youtubeId);
      if (!ytId)
        throw new Error("That doesn't look like a valid YouTube link.");
      return createSubmission(context.supabase, context.userId, {
        title: data.title,
        description: data.description,
        sourceType: "youtube",
        youtubeId: ytId,
      });
    }
    // upload
    if (!data.storagePath) throw new Error("No uploaded file was found.");
    return createSubmission(context.supabase, context.userId, {
      title: data.title,
      description: data.description,
      sourceType: "upload",
      storagePath: data.storagePath,
      fileName: data.fileName,
      fileSize: data.fileSize,
      mimeType: data.mimeType,
    });
  });

/** Delete the signed-in member's own submission + its file. */
export const deleteVideoSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await deleteMySubmission(context.supabase, data.id);
    return { ok: true };
  });

/** Admin: list all submissions, optionally filtered by status. */
export const adminListVideoSubmissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        status: z.enum(["pending", "approved", "rejected"]).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireAdminRole(supabaseAdmin, context.userId);
    return listAllSubmissionsAdmin(
      supabaseAdmin,
      context.userId,
      data.status as SubmissionStatus | undefined,
    ) as Promise<VideoSubmission[]>;
  });

/** Admin: approve or reject a submission. */
export const adminSetVideoSubmissionStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["approved", "rejected"]),
        adminNotes: z.string().trim().max(1000).optional(),
        userNotes: z.string().trim().max(1000).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireAdminRole(supabaseAdmin, context.userId);
    return setSubmissionStatusAdmin(
      supabaseAdmin,
      context.userId,
      data.id,
      data.status as SubmissionStatus,
      data.adminNotes,
      data.userNotes,
    );
  });

/** Admin: update just the notes (admin + member) without changing status. */
export const adminUpdateVideoSubmissionNotes = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        id: z.string().uuid(),
        adminNotes: z.string().trim().max(1000).nullable().optional(),
        userNotes: z.string().trim().max(1000).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireAdminRole(supabaseAdmin, context.userId);
    // Pass `undefined` through unchanged so only the note field actually
    // being edited is written — never clobber the other note with a stale
    // null.
    return updateSubmissionNotesAdmin(
      supabaseAdmin,
      context.userId,
      data.id,
      data.adminNotes,
      data.userNotes,
    );
  });

/** Admin: get a short-lived signed download URL for an uploaded file. */
export const adminDownloadVideoSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireAdminRole(supabaseAdmin, context.userId);
    return getSubmissionDownloadUrlAdmin(supabaseAdmin, data.id);
  });

/** Admin: delete a submission and its uploaded file from storage. */
export const adminDeleteVideoSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireAdminRole(supabaseAdmin, context.userId);
    await deleteSubmissionAdmin(supabaseAdmin, data.id);
    return { ok: true };
  });

/** Admin: count of video submissions awaiting review (status = pending).
 *  Powers the pending badge on the Admin menu and the Videos submenu. */
export const adminGetPendingVideoCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireAdminRole(supabaseAdmin, context.userId);
    return countPendingSubmissions(supabaseAdmin);
  });

/** Admin: count of Admin Comments left by OTHER admins since this admin last
 *  opened the Videos tab. Powers the comment badge on the Admin menu and the
 *  Videos submenu; it clears once the admin has looked. */
export const adminGetAdminCommentCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireAdminRole(supabaseAdmin, context.userId);
    return countUnseenAdminComments(supabaseAdmin, context.userId);
  });

/** Admin: mark other admins' comments as seen (called when the Videos tab
 *  opens) so the comment badge clears. */
export const adminMarkVideoCommentsSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await requireAdminRole(supabaseAdmin, context.userId);
    await markAdminCommentsSeen(supabaseAdmin, context.userId);
    return { ok: true };
  });

/** Member: count of submissions with admin notes they haven't seen yet.
 *  Powers the unread badge on the Submit a Video nav item. */
export const getMyUnseenVideoNotesCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return countMyUnseenVideoNotes(context.supabase, context.userId);
  });

/** Member: mark all their submissions' admin notes as seen. Called when
 *  they load the Submit a Video page so the badge clears. */
export const markMyVideoSubmissionsSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await markMyVideoNotesSeen(context.supabase, context.userId);
    return { ok: true };
  });
