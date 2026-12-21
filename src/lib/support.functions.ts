// Server functions for the support / communications portal.
//
// createSupportTicket is PUBLIC (no auth) — called from the Contact Us form.
// All admin functions are protected (requireSupabaseAuth + admin role check).
// User-facing functions (getMyTickets, getMyTicketReplies, markRepliesRead,
// getUnreadCount) are protected (requireSupabaseAuth) and scoped to the
// caller's user_id.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  createSupportTicket as createTicket,
  getAllSupportTickets,
  getTicketReplies,
  addAdminReply,
  assignTicket,
  deleteTicket,
  getAdminList,
  getAdminChatMessages,
  sendAdminChatMessage,
  markChatRead,
  getSupportCounts,
  getDmThreads,
  getUserTickets,
  getUserTicketReplies,
  markTicketRepliesRead,
  getUnreadReplyCount,
  markMemberRepliesRead,
  type SupportTicketRow,
  type SupportReplyRow,
  type AdminChatMessageRow,
  type SupportTicketStatus,
} from "./support.server";
import type { AdminDmThreadRow } from "./support.server";
import { addUserReply, acknowledgeTicket } from "./support-user.server";
import {
  getMyChatColor,
  setMyChatColor,
  editChatMessage,
  editSupportReply,
  deleteChatMessage,
} from "./support-extras.server";

// ---------------------------------------------------------------------------
// PUBLIC — create a support ticket from the Contact Us form.
// No auth required: the form is on the public home page, but we require
// a signed-in user_id so the ticket is attached to an account. If the
// visitor is not signed in, the ContactForm falls back to just firing the
// CRM tracking event (existing behavior) and skips ticket creation.
// ---------------------------------------------------------------------------
export const createSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        email: z.string().email().max(200),
        firstName: z.string().max(100).optional().default(""),
        lastName: z.string().max(100).optional().default(""),
        phone: z.string().max(50).optional().default(""),
        subject: z.string().min(1).max(200),
        message: z.string().min(1).max(5000),
        category: z.string().max(50).optional().default("general"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    // requireSupabaseAuth attaches context.userId for the signed-in caller.
    // The ContactForm only invokes this when a session exists, so the
    // middleware guarantees a valid user_id for the ticket.
    const userId = context.userId;
    await createTicket({
      userId,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
      subject: data.subject,
      message: data.message,
      category: data.category,
    });
    return "ok";
  });

// ---------------------------------------------------------------------------
// ADMIN — all tickets, replies, assign, reply, delete, admin list, chat.
// Every function verifies the caller is an admin via has_role before
// touching anything.
// ---------------------------------------------------------------------------

export const adminGetTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    // Pass the viewer so each ticket carries the count of member replies THIS
    // admin has not opened yet (the per-ticket "member replied" badge).
    return getAllSupportTickets(context.userId);
  });

/** Mark a ticket's member follow-up replies as opened by the calling admin,
 *  which clears the blue "member replied" badge for that ticket. Admin-gated;
 *  the read marker is per-admin (support_reply_reads is keyed by reply+user). */
export const adminMarkMemberRepliesRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ ticketId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return markMemberRepliesRead(context.userId, data.ticketId);
  });

export const adminGetTicketReplies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ ticketId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return getTicketReplies(data.ticketId);
  });

export const adminReplyToTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        ticketId: z.string().uuid(),
        body: z.string().min(1).max(5000),
        newStatus: z.enum(["new", "assigned", "resolved"]).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return addAdminReply(
      context.userId,
      data.ticketId,
      data.body,
      data.newStatus as SupportTicketStatus | undefined,
    );
  });

export const adminAssignTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        ticketId: z.string().uuid(),
        adminId: z.string().uuid().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return assignTicket(data.ticketId, data.adminId);
  });

export const adminDeleteTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ ticketId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return deleteTicket(data.ticketId);
  });

export const adminGetAdminList = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return getAdminList();
  });

export const adminGetChatMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        recipientId: z.string().uuid().nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return getAdminChatMessages(context.userId, data.recipientId ?? null);
  });

export const adminSendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        body: z.string().min(1).max(2000),
        recipientId: z.string().uuid().nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return sendAdminChatMessage(
      context.userId,
      data.body,
      data.recipientId ?? null,
    );
  });

export const adminMarkChatRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        recipientId: z.string().uuid().nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return markChatRead(context.userId, data.recipientId ?? null);
  });

/** List the caller's 1-on-1 DM threads (with unread counts) for the
 *  recipient selector, plus the unread count for the shared "All admins"
 *  room. Admin-gated. */
export const adminGetDmThreads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return getDmThreads(context.userId);
  });

// Count of new (waiting) support tickets + unread admin-chat messages for
// this admin, for the Support tab badge on the Admin Dashboard. Admin-gated.
export const adminGetSupportCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return getSupportCounts(context.userId);
  });

// ---------------------------------------------------------------------------
// USER — own tickets, replies, mark-read, unread count.
// All scoped to the caller's user_id.
// ---------------------------------------------------------------------------

export const getMyTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return getUserTickets(context.userId);
  });

export const getMyTicketReplies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ ticketId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    return getUserTicketReplies(context.userId, data.ticketId);
  });

export const markMyRepliesRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ ticketId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    return markTicketRepliesRead(context.userId, data.ticketId);
  });

export const getMyUnreadCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return getUnreadReplyCount(context.userId);
  });

// Re-export shared types for client convenience.
export type {
  SupportTicketRow,
  SupportReplyRow,
  AdminChatMessageRow,
  AdminDmThreadRow,
  SupportTicketStatus,
};

// ---------------------------------------------------------------------------
// USER — member follow-up reply + thumbs-up acknowledge.
// Both scoped to the caller's user_id.
// ---------------------------------------------------------------------------

export const userReplyToTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        ticketId: z.string().uuid(),
        body: z.string().min(1).max(5000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    return addUserReply(context.userId, data.ticketId, data.body);
  });

export const userAcknowledgeTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ ticketId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    return acknowledgeTicket(context.userId, data.ticketId);
  });

// ---------------------------------------------------------------------------
// CHAT COLOR — get/set the calling admin's chat bubble color preference.
// Admin-gated.
// ---------------------------------------------------------------------------

export const adminGetMyChatColor = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return getMyChatColor(context.userId);
  });

export const adminSetMyChatColor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        color: z.string().max(20).nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return setMyChatColor(context.userId, data.color);
  });

// ---------------------------------------------------------------------------
// EDIT — edit an admin's own chat message. Admin-gated.
// ---------------------------------------------------------------------------

export const adminEditChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        messageId: z.string().uuid(),
        body: z.string().min(1).max(2000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return editChatMessage(context.userId, data.messageId, data.body);
  });

// ---------------------------------------------------------------------------
// EDIT REPLY — edit the caller's own support reply. Works for both admins
// (editing their admin replies) and members (editing their user replies);
// the helper verifies the reply belongs to the caller. No admin gate so
// members can edit their own replies.
// ---------------------------------------------------------------------------

export const editMyReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        replyId: z.string().uuid(),
        body: z.string().min(1).max(5000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    return editSupportReply(context.userId, data.replyId, data.body);
  });

// ---------------------------------------------------------------------------
// DELETE CHAT — delete the caller's own admin chat message. Admin-gated.
// ---------------------------------------------------------------------------

export const adminDeleteChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ messageId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return deleteChatMessage(context.userId, data.messageId);
  });
