// Announcement / notification server functions. Thin wrappers — real work
// lives in announcements.server.ts. getAnnouncements and markAnnouncementRead
// run as the signed-in user (RLS-enforced); createAnnouncement is admin-only
// (requireSupabaseAuth + has_role('admin')).

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  getAnnouncementsForUser,
  markReadForUser,
  createAnnouncementAdmin,
  deleteAnnouncementAdmin,
  listAllAnnouncementsAdmin,
} from "@/lib/announcements.server";
import type { Announcement } from "@/lib/announcements.server";

export type AnnouncementsResult = {
  announcements: Announcement[];
  readIds: string[];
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

// Admin: create a new announcement.
export const createAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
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
    return await createAnnouncementAdmin(admin, data.title, data.body);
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
