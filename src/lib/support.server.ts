// Server-only data layer for the support / communications portal.
//
// Reads/writes the support_tickets, support_replies, support_reply_reads,
// and admin_chat_messages tables using the admin client (bypasses RLS) —
// only ever reached after the calling server function has verified the
// caller's identity via requireSupabaseAuth, and all queries are scoped
// to that caller's user_id (or verified as admin before any cross-user
// read).
//
// The "admin" here is a role check, not a hardcoded user — admin-only
// functions verify the caller with has_role before touching anything.

import { supabaseAdmin } from "@/integrations/supabase/client.server";

// ---------------------------------------------------------------------------
// Types — returned to the client as plain DTOs
// ---------------------------------------------------------------------------

export type SupportTicketStatus = "new" | "assigned" | "resolved";

export type SupportTicketRow = {
  id: string;
  userId: string;
  subject: string;
  message: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  status: SupportTicketStatus;
  assignedTo: string | null; // admin user_id
  assignedToName: string | null; // resolved admin display name
  createdAt: string;
  updatedAt: string;
  authorName: string; // the user who submitted the ticket
  authorEmail: string;
  replyCount: number;
  unreadReplyCount: number;
  userAcknowledged: boolean; // member confirmed a resolved ticket (thumbs up)
  userReplyCount?: number; // admin view: count of member follow-up replies
  participantAdminNames: string[]; // admins who have replied (excluding the assigned admin)
};

export type SupportReplyRow = {
  id: string;
  ticketId: string;
  authorId: string;
  authorRole: "admin" | "user";
  authorName: string;
  body: string;
  isResolution: boolean;
  createdAt: string;
  editedAt: string | null;
  authorColor: string | null;
};

export type AdminChatMessageRow = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  authorColor: string | null;
};

// ---------------------------------------------------------------------------
// Admin helpers — admin identity is verified by the calling server fn
// ---------------------------------------------------------------------------

/** All admins for the assign-to dropdown (with their chat color). */
export async function getAdminList(): Promise<
  { id: string; name: string; chatColor: string | null }[]
> {
  const admin = supabaseAdmin;
  const [rolesRes, profilesRes] = await Promise.all([
    admin.from("user_roles").select("user_id").eq("role", "admin"),
    admin.from("profiles").select("id, first_name, last_name, chat_color"),
  ]);
  const profiles = (profilesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
    chat_color: string | null;
  }[];
  const nameById = new Map<string, string>();
  const colorById = new Map<string, string | null>();
  for (const p of profiles) {
    const full = [p.first_name, p.last_name].filter(Boolean).join(" ");
    nameById.set(p.id, full || "Unknown");
    colorById.set(p.id, p.chat_color ?? null);
  }
  const adminIds = ((rolesRes.data ?? []) as { user_id: string }[]).map(
    (r) => r.user_id,
  );
  return adminIds
    .map((id) => ({
      id,
      name: nameById.get(id) ?? "Unknown",
      chatColor: colorById.get(id) ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** All tickets across all users, with the assignee name and reply count. */
export async function getAllSupportTickets(): Promise<SupportTicketRow[]> {
  const admin = supabaseAdmin;
  const [ticketsRes, profilesRes, repliesRes] = await Promise.all([
    admin.from("support_tickets").select("*"),
    admin.from("profiles").select("id, first_name, last_name"),
    admin.from("support_replies").select("ticket_id, author_role, author_id"),
  ]);

  const profiles = (profilesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
  }[];
  const nameById = new Map<string, string>();
  for (const p of profiles) {
    const full = [p.first_name, p.last_name].filter(Boolean).join(" ");
    nameById.set(p.id, full || "Unknown");
  }

  const replyCountByTicket = new Map<string, number>();
  const userReplyCountByTicket = new Map<string, number>();
  const adminParticipantsByTicket = new Map<string, Set<string>>();
  for (const r of (repliesRes.data ?? []) as {
    ticket_id: string;
    author_role: string;
    author_id: string;
  }[]) {
    replyCountByTicket.set(
      r.ticket_id,
      (replyCountByTicket.get(r.ticket_id) ?? 0) + 1,
    );
    if (r.author_role === "user") {
      userReplyCountByTicket.set(
        r.ticket_id,
        (userReplyCountByTicket.get(r.ticket_id) ?? 0) + 1,
      );
    } else if (r.author_role === "admin") {
      let set = adminParticipantsByTicket.get(r.ticket_id);
      if (!set) {
        set = new Set<string>();
        adminParticipantsByTicket.set(r.ticket_id, set);
      }
      set.add(r.author_id);
    }
  }

  const rows = (ticketsRes.data ?? []) as {
    id: string;
    user_id: string;
    subject: string;
    message: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    status: string;
    assigned_to: string | null;
    user_acknowledged: boolean | null;
    created_at: string;
    updated_at: string;
  }[];

  return rows
    .map((r) => {
      const participantIds = adminParticipantsByTicket.get(r.id);
      const assignedId = r.assigned_to ?? null;
      const participantNames: string[] = [];
      if (participantIds) {
        for (const pid of participantIds) {
          if (pid === assignedId) continue;
          const nm = nameById.get(pid);
          if (nm && !participantNames.includes(nm)) participantNames.push(nm);
        }
      }
      return {
        id: r.id,
        userId: r.user_id,
        subject: r.subject,
        message: r.message,
        email: r.email,
        firstName: r.first_name ?? null,
        lastName: r.last_name ?? null,
        phone: r.phone ?? null,
        status: (r.status === "assigned" || r.status === "resolved"
          ? r.status
          : "new") as SupportTicketStatus,
        assignedTo: r.assigned_to ?? null,
        assignedToName: r.assigned_to
          ? (nameById.get(r.assigned_to) ?? null)
          : null,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        authorName: nameById.get(r.user_id) ?? "Unknown",
        authorEmail: r.email,
        replyCount: replyCountByTicket.get(r.id) ?? 0,
        unreadReplyCount: 0,
        userAcknowledged: r.user_acknowledged ?? false,
        userReplyCount: userReplyCountByTicket.get(r.id) ?? 0,
        participantAdminNames: participantNames,
      };
    })
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
}

/** All replies for a ticket (admin view — sees both user and admin replies). */
export async function getTicketReplies(
  ticketId: string,
): Promise<SupportReplyRow[]> {
  const admin = supabaseAdmin;
  const [repliesRes, profilesRes] = await Promise.all([
    admin
      .from("support_replies")
      .select(
        "id, ticket_id, author_id, author_role, body, is_resolution, created_at, edited_at",
      )
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true }),
    admin.from("profiles").select("id, first_name, last_name, chat_color"),
  ]);
  const profiles = (profilesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
    chat_color: string | null;
  }[];
  const nameById = new Map<string, string>();
  const colorById = new Map<string, string | null>();
  for (const p of profiles) {
    const full = [p.first_name, p.last_name].filter(Boolean).join(" ");
    nameById.set(p.id, full || "Unknown");
    colorById.set(p.id, p.chat_color ?? null);
  }
  const rows = (repliesRes.data ?? []) as {
    id: string;
    ticket_id: string;
    author_id: string;
    author_role: string;
    body: string;
    is_resolution: boolean | null;
    created_at: string;
    edited_at: string | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    ticketId: r.ticket_id,
    authorId: r.author_id,
    authorRole: (r.author_role === "admin" ? "admin" : "user") as
      "admin" | "user",
    authorName: nameById.get(r.author_id) ?? "Unknown",
    body: r.body,
    isResolution: r.is_resolution ?? false,
    createdAt: r.created_at,
    editedAt: r.edited_at ?? null,
    authorColor: colorById.get(r.author_id) ?? null,
  }));
}

/** Insert an admin reply, bump ticket updated_at, and mark ticket as
 *  assigned/resolved as appropriate. Never re-resolves an already-resolved
 *  ticket (the UI hides the button, but the server guards too). */
export async function addAdminReply(
  adminId: string,
  ticketId: string,
  body: string,
  newStatus?: SupportTicketStatus,
): Promise<boolean> {
  const admin = supabaseAdmin;

  // Read current status so we don't re-resolve a resolved ticket.
  const { data: ticket, error: readErr } = await admin
    .from("support_tickets")
    .select("status")
    .eq("id", ticketId)
    .maybeSingle();
  if (readErr || !ticket) throw new Error("Ticket not found");

  const { error: replyErr } = await admin.from("support_replies").insert({
    ticket_id: ticketId,
    author_id: adminId,
    author_role: "admin",
    body,
    is_resolution: newStatus === "resolved",
  });
  if (replyErr) throw new Error("Could not post reply");

  const update: {
    updated_at: string;
    status?: string;
    assigned_to?: string;
  } = { updated_at: new Date().toISOString() };
  if (newStatus === "resolved" && ticket.status !== "resolved") {
    update.status = "resolved";
  } else if (ticket.status !== "resolved") {
    // Auto-assign to the replying admin if not already assigned.
    update.status = "assigned";
    update.assigned_to = adminId;
  }
  const { error: ticketErr } = await admin
    .from("support_tickets")
    .update(update)
    .eq("id", ticketId);
  if (ticketErr) throw new Error("Could not update ticket");
  return true;
}

/** Assign a ticket to a specific admin (or unassign with null).
 *  Never downgrades a resolved ticket — assigning only moves a new/assigned
 *  ticket to "assigned" (or back to "new" when unassigned). */
export async function assignTicket(
  ticketId: string,
  adminId: string | null,
): Promise<boolean> {
  const admin = supabaseAdmin;
  // Read current status so we don't clobber a resolved ticket.
  const { data: ticket, error: readErr } = await admin
    .from("support_tickets")
    .select("status")
    .eq("id", ticketId)
    .maybeSingle();
  if (readErr || !ticket) throw new Error("Could not assign ticket");

  const update: {
    assigned_to: string | null;
    status?: string;
    updated_at: string;
  } = {
    assigned_to: adminId,
    updated_at: new Date().toISOString(),
  };
  if (ticket.status !== "resolved") {
    update.status = adminId ? "assigned" : "new";
  }

  const { error } = await admin
    .from("support_tickets")
    .update(update)
    .eq("id", ticketId);
  if (error) throw new Error("Could not assign ticket");
  return true;
}

/** Hard-delete a ticket (and its replies cascade). */
export async function deleteTicket(ticketId: string): Promise<boolean> {
  const admin = supabaseAdmin;
  const { error } = await admin
    .from("support_tickets")
    .delete()
    .eq("id", ticketId);
  if (error) throw new Error("Could not delete ticket");
  return true;
}

// ---------------------------------------------------------------------------
// Admin chat
// ---------------------------------------------------------------------------

export async function getAdminChatMessages(): Promise<AdminChatMessageRow[]> {
  const admin = supabaseAdmin;
  const [msgsRes, profilesRes] = await Promise.all([
    admin
      .from("admin_chat_messages")
      .select("id, author_id, body, created_at, edited_at")
      .order("created_at", { ascending: true })
      .limit(200),
    admin.from("profiles").select("id, first_name, last_name, chat_color"),
  ]);
  const profiles = (profilesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
    chat_color: string | null;
  }[];
  const nameById = new Map<string, string>();
  const colorById = new Map<string, string | null>();
  for (const p of profiles) {
    const full = [p.first_name, p.last_name].filter(Boolean).join(" ");
    nameById.set(p.id, full || "Unknown");
    colorById.set(p.id, p.chat_color ?? null);
  }
  const rows = (msgsRes.data ?? []) as {
    id: string;
    author_id: string;
    body: string;
    created_at: string;
    edited_at: string | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    authorId: r.author_id,
    authorName: nameById.get(r.author_id) ?? "Unknown",
    body: r.body,
    createdAt: r.created_at,
    editedAt: r.edited_at ?? null,
    authorColor: colorById.get(r.author_id) ?? null,
  }));
}

export async function sendAdminChatMessage(
  adminId: string,
  body: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  const { error } = await admin.from("admin_chat_messages").insert({
    author_id: adminId,
    body,
  });
  if (error) throw new Error("Could not send chat message");
  return true;
}

/** Mark every existing chat message as read by this admin (called when they
 *  view the chat tab). Idempotent — PK is (message_id, user_id). */
export async function markChatRead(userId: string): Promise<boolean> {
  const admin = supabaseAdmin;
  const { data: msgs, error: msgsErr } = await admin
    .from("admin_chat_messages")
    .select("id")
    .neq("author_id", userId);
  if (msgsErr) throw new Error("Could not fetch chat messages");
  const ids = ((msgs ?? []) as { id: string }[]).map((m) => m.id);
  if (ids.length === 0) return true;
  const rows = ids.map((id) => ({ message_id: id, user_id: userId }));
  const { error: readErr } = await admin
    .from("admin_chat_reads")
    .upsert(rows, { onConflict: "message_id,user_id" });
  if (readErr) throw new Error("Could not mark chat as read");
  return true;
}

/** Count of chat messages this admin has NOT yet read (excluding their own). */
export async function getUnreadChatCount(userId: string): Promise<number> {
  const admin = supabaseAdmin;
  const { data: msgs, error: msgsErr } = await admin
    .from("admin_chat_messages")
    .select("id")
    .neq("author_id", userId);
  if (msgsErr || !msgs) return 0;
  const ids = ((msgs ?? []) as { id: string }[]).map((m) => m.id);
  if (ids.length === 0) return 0;
  const { data: reads, error: readErr } = await admin
    .from("admin_chat_reads")
    .select("message_id")
    .eq("user_id", userId)
    .in("message_id", ids);
  if (readErr || !reads) return ids.length;
  const readIds = new Set(
    ((reads ?? []) as { message_id: string }[]).map((r) => r.message_id),
  );
  return ids.filter((id) => !readIds.has(id)).length;
}

/** Admin counts for the Support tab badge: new (waiting) tickets + unread
 *  admin-chat messages for this admin. Used by the Admin Dashboard Support
 *  tab badge and the inner Tickets / Admin Chat tab badges. */
export async function getSupportCounts(
  userId: string,
): Promise<{ newTickets: number; chatCount: number }> {
  const admin = supabaseAdmin;
  const [ticketsRes, unreadChat] = await Promise.all([
    admin
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    getUnreadChatCount(userId),
  ]);
  return {
    newTickets: ticketsRes.count ?? 0,
    chatCount: unreadChat,
  };
}

// ---------------------------------------------------------------------------
// User-facing helpers
// ---------------------------------------------------------------------------

/** Create a support ticket from the Contact Us form. */
export async function createSupportTicket(input: {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  subject: string;
  message: string;
}): Promise<string> {
  const admin = supabaseAdmin;
  const { data, error } = await admin.from("support_tickets").insert({
    user_id: input.userId,
    email: input.email,
    first_name: input.firstName || null,
    last_name: input.lastName || null,
    phone: input.phone || null,
    subject: input.subject,
    message: input.message,
    status: "new",
  });
  if (error) throw new Error("Could not create support ticket");
  // data is typically null on insert without .select(); return a sentinel.
  void data;
  return "ok";
}

/** Get the calling user's own tickets with reply counts and unread counts. */
export async function getUserTickets(
  userId: string,
): Promise<SupportTicketRow[]> {
  const admin = supabaseAdmin;
  const ticketsRes = await admin
    .from("support_tickets")
    .select("*")
    .eq("user_id", userId);
  const ticketIds = ((ticketsRes.data ?? []) as { id: string }[]).map(
    (t) => t.id,
  );
  const repliesRes = ticketIds.length
    ? await admin
        .from("support_replies")
        .select("id, ticket_id, author_role")
        .in("ticket_id", ticketIds)
    : {
        data: [] as {
          id: string;
          ticket_id: string;
          author_role: string;
        }[],
        error: null,
      };

  const replies = (repliesRes.data ?? []) as {
    id: string;
    ticket_id: string;
    author_role: string;
  }[];

  // Look up which admin replies the user has already read.
  const adminReplyIds = replies
    .filter((r) => r.author_role === "admin")
    .map((r) => r.id);
  const readsRes = adminReplyIds.length
    ? await admin
        .from("support_reply_reads")
        .select("reply_id")
        .eq("user_id", userId)
        .in("reply_id", adminReplyIds)
    : { data: [] as { reply_id: string }[], error: null };
  const readReplyIds = new Set(
    ((readsRes.data ?? []) as { reply_id: string }[]).map((r) => r.reply_id),
  );

  // Per-ticket total replies and unread admin replies.
  const replyCountByTicket = new Map<string, number>();
  const unreadAdminByTicket = new Map<string, number>();
  for (const r of replies) {
    replyCountByTicket.set(
      r.ticket_id,
      (replyCountByTicket.get(r.ticket_id) ?? 0) + 1,
    );
    if (r.author_role === "admin" && !readReplyIds.has(r.id)) {
      unreadAdminByTicket.set(
        r.ticket_id,
        (unreadAdminByTicket.get(r.ticket_id) ?? 0) + 1,
      );
    }
  }

  const rows = (ticketsRes.data ?? []) as {
    id: string;
    user_id: string;
    subject: string;
    message: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    status: string;
    assigned_to: string | null;
    user_acknowledged: boolean | null;
    created_at: string;
    updated_at: string;
  }[];

  return rows
    .map((r) => ({
      id: r.id,
      userId: r.user_id,
      subject: r.subject,
      message: r.message,
      email: r.email,
      firstName: r.first_name ?? null,
      lastName: r.last_name ?? null,
      phone: r.phone ?? null,
      status: (r.status === "assigned" || r.status === "resolved"
        ? r.status
        : "new") as SupportTicketStatus,
      assignedTo: r.assigned_to ?? null,
      assignedToName: null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      authorName:
        [r.first_name, r.last_name].filter(Boolean).join(" ") || "Unknown",
      authorEmail: r.email,
      replyCount: replyCountByTicket.get(r.id) ?? 0,
      unreadReplyCount: unreadAdminByTicket.get(r.id) ?? 0,
      userAcknowledged: r.user_acknowledged ?? false,
      participantAdminNames: [],
    }))
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
}

/** Get replies for a user's own ticket (RLS scopes to their tickets, but we
 *  also verify ownership server-side for belt-and-suspenders). */
export async function getUserTicketReplies(
  userId: string,
  ticketId: string,
): Promise<SupportReplyRow[]> {
  const admin = supabaseAdmin;
  // Verify the ticket belongs to the caller.
  const { data: ticket, error: ticketErr } = await admin
    .from("support_tickets")
    .select("id, user_id")
    .eq("id", ticketId)
    .maybeSingle();
  if (ticketErr || !ticket || ticket.user_id !== userId) {
    throw new Error("Ticket not found");
  }
  return getTicketReplies(ticketId);
}

/** Mark admin replies on a user's ticket as read (so the notification badge
 *  clears). */
export async function markTicketRepliesRead(
  userId: string,
  ticketId: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  // Verify ownership.
  const { data: ticket, error: ticketErr } = await admin
    .from("support_tickets")
    .select("id, user_id")
    .eq("id", ticketId)
    .maybeSingle();
  if (ticketErr || !ticket || ticket.user_id !== userId) {
    throw new Error("Ticket not found");
  }
  // Find all admin replies on this ticket that the user hasn't read yet.
  const { data: unreadReplies, error: repliesErr } = await admin
    .from("support_replies")
    .select("id")
    .eq("ticket_id", ticketId)
    .eq("author_role", "admin");
  if (repliesErr) throw new Error("Could not fetch replies");
  const replyIds = ((unreadReplies ?? []) as { id: string }[]).map((r) => r.id);
  if (replyIds.length === 0) return true;
  // Insert read rows for each (idempotent — PK is reply_id + user_id).
  const rows = replyIds.map((rid) => ({
    reply_id: rid,
    user_id: userId,
  }));
  const { error: readErr } = await admin
    .from("support_reply_reads")
    .upsert(rows, { onConflict: "reply_id,user_id" });
  if (readErr) throw new Error("Could not mark replies as read");
  return true;
}

/** Count of unread admin replies across the user's tickets — for the
 *  notification badge on the Messages link. */
export async function getUnreadReplyCount(userId: string): Promise<number> {
  const admin = supabaseAdmin;
  // Get the user's ticket IDs.
  const { data: ticketRows, error: ticketErr } = await admin
    .from("support_tickets")
    .select("id")
    .eq("user_id", userId);
  if (ticketErr || !ticketRows) return 0;
  const ticketIds = new Set<string>(
    (ticketRows as { id: string }[]).map((t) => t.id),
  );
  if (ticketIds.size === 0) return 0;

  // Get all admin replies on the user's tickets.
  const { data: adminReplies, error } = await admin
    .from("support_replies")
    .select("id, ticket_id, author_role")
    .eq("author_role", "admin")
    .in("ticket_id", [...ticketIds]);
  if (error || !adminReplies) return 0;

  const userReplyIds = (
    adminReplies as {
      id: string;
      ticket_id: string;
      author_role: string;
    }[]
  )
    .filter((r) => ticketIds.has(r.ticket_id))
    .map((r) => r.id);
  if (userReplyIds.length === 0) return 0;

  // Count how many of those have a read row for this user.
  const { data: reads, error: readErr } = await admin
    .from("support_reply_reads")
    .select("reply_id")
    .eq("user_id", userId)
    .in("reply_id", userReplyIds);
  if (readErr || !reads) return userReplyIds.length;
  const readIds = new Set(
    (reads as { reply_id: string }[]).map((r) => r.reply_id),
  );
  return userReplyIds.filter((id) => !readIds.has(id)).length;
}
