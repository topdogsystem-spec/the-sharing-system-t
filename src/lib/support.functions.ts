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
  getSupportCounts,
  getUserTickets,
  getUserTicketReplies,
  markTicketRepliesRead,
  getUnreadReplyCount,
  type SupportTicketRow,
  type SupportReplyRow,
  type AdminChatMessageRow,
  type SupportTicketStatus,
} from "./support.server";

// ---------------------------------------------------------------------------
// PUBLIC — create a support ticket from the Contact Us form.
// No auth required: the form is on the public home page, but we require
// a signed-in user_id so the ticket is attached to an account. If the
// visitor is not signed in, the ContactForm falls back to just firing the
// CRM tracking event (existing behavior) and skips ticket creation.
// ---------------------------------------------------------------------------
export const createSupportTicket = createServerFn({ method: "POST" })
  .validator((data) =>
    z
      .object({
        email: z.string().email().max(200),
        firstName: z.string().max(100).optional().default(""),
        lastName: z.string().max(100).optional().default(""),
        phone: z.string().max(50).optional().default(""),
        subject: z.string().min(1).max(200),
        message: z.string().min(1).max(5000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    // The ContactForm runs in the browser and only calls this when the
    // user is signed in. The auth middleware attaches context.userId when
    // present, but this is a public fn — we can't require it. Instead,
    // read the session from the browser client inside the form and pass
    // the userId as part of the data. We'll accept it via context if the
    // middleware ran, otherwise the form passes it explicitly.
    const userId = (context as { userId?: string } | undefined)?.userId;
    if (!userId) {
      // No signed-in user — the form should have skipped this call.
      throw new Error("Not authenticated");
    }
    await createTicket({
      userId,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
      subject: data.subject,
      message: data.message,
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
    return getAllSupportTickets();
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
    return getAdminChatMessages();
  });

export const adminSendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ body: z.string().min(1).max(2000) }).parse(data),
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
    return sendAdminChatMessage(context.userId, data.body);
  });

// Count of new (waiting) support tickets + total admin-chat messages, for
// the Support tab badge on the Admin Dashboard. Admin-gated.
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
    return getSupportCounts();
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
  SupportTicketStatus,
};
