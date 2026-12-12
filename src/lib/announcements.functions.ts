// Announcement / notification server functions. Thin wrappers — real work
// lives in announcements.server.ts. getAnnouncements and markAnnouncementRead
// run as the signed-in user (RLS-enforced); createAnnouncement, updateAnnouncement
// and deleteAnnouncement are admin-only (requireSupabaseAuth + has_role('admin')).

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  getAnnouncementsForUser,
  markReadForUser,
  dismissAnnouncementForUser,
  createAnnouncementAdmin,
  updateAnnouncementAdmin,
  deleteAnnouncementAdmin,
  listAllAnnouncementsAdmin,
  publishAnnouncementAdmin,
} from "@/lib/announcements.server";
import type { Announcement } from "@/lib/announcements.server";

export type AnnouncementsResult = {
  announcements: Announcement[];
  readIds: string[];
};

export type AdminAnnouncementsResult = {
  announcements: Announcement[];
  // Unique member view count per announcement id.
  viewCounts: Record<string, number>;
};

// Returns all announcements + the caller's read ids (newest first).
export const getAnnouncements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return await getAnnouncementsForUser(context.supabase);
  });

// Mark one announcement as read for the caller.
export const markAnnouncementRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ announcementId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await markReadForUser(
      context.supabase,
      context.userId,
      data.announcementId,
    );
    return { ok: true };
  });

// Dismiss (hide) one announcement for the caller — removes it from their
// notification center without deleting it for other users.
export const dismissAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ announcementId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await dismissAnnouncementForUser(
      context.supabase,
      context.userId,
      data.announcementId,
    );
    return { ok: true };
  });

// Admin: create a new announcement.
export const createAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        title: z.string().min(1).max(200),
        body: z.string().min(1).max(5000),
        isDraft: z.boolean().optional().default(false),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin, error: adminErr } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (adminErr || !isAdmin) {
      throw new Error("Forbidden: admin access required");
    }

    // Enforce a maximum of 20 announcements: if we're at the cap, delete the
    // oldest announcement(s) before inserting the new one so we never exceed
    // 20. This keeps the notification center from growing unbounded.
    // Only count published announcements toward the cap.
    const { data: existing, error: countErr } = await admin
      .from("announcements")
      .select("id, created_at")
      .eq("is_draft", false)
      .order("created_at", { ascending: true });

    if (countErr) throw countErr;

    if (existing && existing.length >= 20 && !data.isDraft) {
      const surplus = existing.slice(0, existing.length - 19);
      for (const row of surplus) {
        await deleteAnnouncementAdmin(admin, row.id as string);
      }
    }

    return await createAnnouncementAdmin(
      admin,
      data.title,
      data.body,
      data.isDraft,
    );
  });

// Admin: update an existing announcement (title + body).
export const updateAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        announcementId: z.string().uuid(),
        title: z.string().min(1).max(200),
        body: z.string().min(1).max(5000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin, error: adminErr } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (adminErr || !isAdmin) {
      throw new Error("Forbidden: admin access required");
    }
    return await updateAnnouncementAdmin(
      admin,
      data.announcementId,
      data.title,
      data.body,
    );
  });

// Admin: list all announcements for the management table (newest first).
export const listAllAnnouncements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin, error: adminErr } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (adminErr || !isAdmin) {
      throw new Error("Forbidden: admin access required");
    }
    return await listAllAnnouncementsAdmin(admin);
  });

// Admin: publish a draft announcement (flip is_draft to false) so it becomes
// visible to members in their notification center.
export const publishAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ announcementId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin, error: adminErr } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (adminErr || !isAdmin) {
      throw new Error("Forbidden: admin access required");
    }

    // Enforce a maximum of 20 published announcements: if we're at the cap,
    // delete the oldest before publishing this one.
    const { data: existing, error: countErr } = await admin
      .from("announcements")
      .select("id, created_at")
      .eq("is_draft", false)
      .order("created_at", { ascending: true });

    if (countErr) throw countErr;

    if (existing && existing.length >= 20) {
      const surplus = existing.slice(0, existing.length - 19);
      for (const row of surplus) {
        await deleteAnnouncementAdmin(admin, row.id as string);
      }
    }

    return await publishAnnouncementAdmin(admin, data.announcementId);
  });

// Admin: delete an announcement and its uploaded graphics.
export const deleteAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ announcementId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin, error: adminErr } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (adminErr || !isAdmin) {
      throw new Error("Forbidden: admin access required");
    }
    await deleteAnnouncementAdmin(admin, data.announcementId);
    return { ok: true };
  });
