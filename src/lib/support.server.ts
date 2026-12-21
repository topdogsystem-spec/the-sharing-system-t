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
//
// Ticket CRUD (SupportTicketRow, createSupportTicket, getAllSupportTickets,
// getUserTickets) lives in support-tickets.server.ts and is re-exported
// below so existing imports from "./support.server" keep working.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { SupportTicketStatus } from "./support-tickets.server";
import { getUnreadMemberReplyTotal } from "./support-tickets.server";

// Re-export the ticket types + CRUD from the focused module.
export {
  type SupportTicketStatus,
  type SupportTicketRow,
  createSupportTicket,
  getAllSupportTickets,
  getUserTickets,
  getUnreadMemberReplyCounts,
  getUnreadMemberReplyTotal,
  markMemberRepliesRead,
} from "./support-tickets.server";

// ---------------------------------------------------------------------------
// Types — returned to the client as plain DTOs
// ---------------------------------------------------------------------------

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
  /** Whether the ticket owner has viewed this admin reply (from
   *  support_reply_reads). Always false for user-authored replies. */
  seenByUser: boolean;
};

export type AdminChatMessageRow = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  authorColor: string | null;
  recipientId: string | null;
};

/** A DM thread summary for the recipient selector. */
export type AdminDmThreadRow = {
  recipientId: string;
  recipientName: string;
  lastMessageAt: string;
  unreadCount: number;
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

  // Look up which admin replies the ticket owner has already viewed.
  const adminReplyIds = rows
    .filter((r) => r.author_role === "admin")
    .map((r) => r.id);
  const readReplyIds = new Set<string>();
  if (adminReplyIds.length > 0) {
    const { data: reads } = await admin
      .from("support_reply_reads")
      .select("reply_id")
      .in("reply_id", adminReplyIds);
    for (const r of (reads ?? []) as { reply_id: string }[]) {
      readReplyIds.add(r.reply_id);
    }
  }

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
    seenByUser: r.author_role === "admin" ? readReplyIds.has(r.id) : false,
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

/** Load messages for a single thread.
 *  - recipientId null → the shared "All admins" room (recipient_id is null).
 *  - recipientId set  → the 1-on-1 DM between the caller and that admin
 *    (messages where one party is the author and the other is the recipient).
 *  Only messages the caller is a party to are returned; the RLS policy
 *  enforces this at the DB too. */
export async function getAdminChatMessages(
  userId: string,
  recipientId: string | null,
): Promise<AdminChatMessageRow[]> {
  const admin = supabaseAdmin;
  let query = admin
    .from("admin_chat_messages")
    .select("id, author_id, recipient_id, body, created_at, edited_at")
    .order("created_at", { ascending: true })
    .limit(200);
  if (recipientId === null) {
    // Shared room: messages with no recipient.
    query = query.is("recipient_id", null);
  } else {
    // 1-on-1: messages between me and recipientId (either direction).
    query = query
      .not("recipient_id", "is", null)
      .or(
        `and(author_id.eq.${userId},recipient_id.eq.${recipientId}),and(author_id.eq.${recipientId},recipient_id.eq.${userId})`,
      );
  }
  const [msgsRes, profilesRes] = await Promise.all([
    query,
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
    recipient_id: string | null;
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
    recipientId: r.recipient_id ?? null,
  }));
}

export async function sendAdminChatMessage(
  adminId: string,
  body: string,
  recipientId: string | null,
): Promise<boolean> {
  const admin = supabaseAdmin;
  const { error } = await admin.from("admin_chat_messages").insert({
    author_id: adminId,
    body,
    recipient_id: recipientId,
  });
  if (error) throw new Error("Could not send chat message");
  return true;
}

/** Mark every existing message in a thread as read by this admin. For the
 *  shared room that's all messages not authored by them; for a DM it's the
 *  messages from the other party. Idempotent — PK is (message_id, user_id). */
export async function markChatRead(
  userId: string,
  recipientId: string | null,
): Promise<boolean> {
  const admin = supabaseAdmin;
  let query = admin
    .from("admin_chat_messages")
    .select("id")
    .neq("author_id", userId);
  if (recipientId === null) {
    query = query.is("recipient_id", null);
  } else {
    // Only the other party's messages in this DM thread.
    query = query.eq("recipient_id", userId).eq("author_id", recipientId);
  }
  const { data: msgs, error: msgsErr } = await query;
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

/** Count of chat messages this admin has NOT yet read across ALL threads
 *  (shared room + every DM). Excludes their own messages. */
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

/** Count unread messages in the shared "All admins" room (recipient_id IS
 *  NULL) that the caller hasn't authored and hasn't marked read. */
async function getSharedRoomUnread(userId: string): Promise<number> {
  const admin = supabaseAdmin;
  const { data: msgs, error } = await admin
    .from("admin_chat_messages")
    .select("id")
    .is("recipient_id", null)
    .neq("author_id", userId);
  if (error || !msgs) return 0;
  const ids = (msgs as { id: string }[]).map((m) => m.id);
  if (ids.length === 0) return 0;
  const { data: reads, error: readErr } = await admin
    .from("admin_chat_reads")
    .select("message_id")
    .eq("user_id", userId)
    .in("message_id", ids);
  if (readErr || !reads) return ids.length;
  const readIds = new Set(
    (reads as { message_id: string }[]).map((r) => r.message_id),
  );
  return ids.filter((id) => !readIds.has(id)).length;
}

/** List the caller's DM threads (other admins they have exchanged messages
 *  with), with the last message time and per-thread unread count. Also
 *  returns the unread count for the shared "All admins" room so the
 *  sidebar can badge it. The shared room is the default selector option
 *  so it's not a "thread" but needs its own badge. */
export async function getDmThreads(
  userId: string,
): Promise<{ sharedRoomUnread: number; threads: AdminDmThreadRow[] }> {
  const admin = supabaseAdmin;
  // All DM messages where the caller is a party (not the shared room).
  const { data: msgs, error } = await admin
    .from("admin_chat_messages")
    .select("id, author_id, recipient_id, created_at")
    .not("recipient_id", "is", null)
    .or(`author_id.eq.${userId},recipient_id.eq.${userId}`)
    .order("created_at", { ascending: false });
  if (error || !msgs)
    return { sharedRoomUnread: await getSharedRoomUnread(userId), threads: [] };
  const rows = msgs as {
    id: string;
    author_id: string;
    recipient_id: string;
    created_at: string;
  }[];

  // Group by the "other" admin id.
  const byOther = new Map<string, { lastAt: string; messageIds: string[] }>();
  for (const m of rows) {
    const other = m.author_id === userId ? m.recipient_id : m.author_id;
    const existing = byOther.get(other);
    if (!existing) {
      byOther.set(other, { lastAt: m.created_at, messageIds: [m.id] });
    } else {
      existing.messageIds.push(m.id);
      if (new Date(m.created_at) > new Date(existing.lastAt)) {
        existing.lastAt = m.created_at;
      }
    }
  }

  if (byOther.size === 0)
    return { sharedRoomUnread: await getSharedRoomUnread(userId), threads: [] };

  // Resolve names for the other admins.
  const otherIds = [...byOther.keys()];
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, first_name, last_name")
    .in("id", otherIds);
  const nameById = new Map<string, string>();
  for (const p of (profiles ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
  }[]) {
    const full = [p.first_name, p.last_name].filter(Boolean).join(" ");
    nameById.set(p.id, full || "Unknown");
  }

  // Compute unread counts per thread (messages from the other party not yet
  // read by the caller).
  const allInboundIds = rows
    .filter((m) => m.author_id !== userId)
    .map((m) => m.id);
  const readSet = new Set<string>();
  if (allInboundIds.length > 0) {
    const { data: reads } = await admin
      .from("admin_chat_reads")
      .select("message_id")
      .eq("user_id", userId)
      .in("message_id", allInboundIds);
    for (const r of (reads ?? []) as { message_id: string }[]) {
      readSet.add(r.message_id);
    }
  }

  const threads: AdminDmThreadRow[] = [];
  for (const [otherId, info] of byOther.entries()) {
    const unread = info.messageIds.filter(
      (id) => !readSet.has(id) && allInboundIds.includes(id),
    ).length;
    threads.push({
      recipientId: otherId,
      recipientName: nameById.get(otherId) ?? "Unknown",
      lastMessageAt: info.lastAt,
      unreadCount: unread,
    });
  }
  threads.sort(
    (a, b) =>
      new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
  );
  const sharedRoomUnread = await getSharedRoomUnread(userId);
  return { sharedRoomUnread, threads };
}

/** Admin counts for the Support tab badge: new (waiting) tickets, unread
 *  admin-chat messages for this admin (across all threads), and member
 *  follow-up replies this admin has not opened yet.
 *
 *  memberReplies is what makes a member's answer to an existing ticket raise
 *  a badge: a follow-up leaves the ticket "assigned" (or reopens a resolved
 *  one), so the status-based newTickets count never moves for it. */
export async function getSupportCounts(
  userId: string,
): Promise<{ newTickets: number; chatCount: number; memberReplies: number }> {
  const admin = supabaseAdmin;
  const [ticketsRes, unreadChat, memberReplies] = await Promise.all([
    admin
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    getUnreadChatCount(userId),
    getUnreadMemberReplyTotal(userId),
  ]);
  return {
    newTickets: ticketsRes.count ?? 0,
    chatCount: unreadChat,
    memberReplies,
  };
}

// ---------------------------------------------------------------------------
// User-facing helpers
// ---------------------------------------------------------------------------

/** Get replies for a user's own ticket (RLS scopes to their tickets, but we
 *  also verify ownership server-side for belt-and-suspenders). */
export async function getUserTicketReplies(
  userId: string,
  ticketId: string,
): Promise<SupportReplyRow[]> {
  const admin = supabaseAdmin;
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
  const { data: ticket, error: ticketErr } = await admin
    .from("support_tickets")
    .select("id, user_id")
    .eq("id", ticketId)
    .maybeSingle();
  if (ticketErr || !ticket || ticket.user_id !== userId) {
    throw new Error("Ticket not found");
  }
  const { data: unreadReplies, error: repliesErr } = await admin
    .from("support_replies")
    .select("id")
    .eq("ticket_id", ticketId)
    .eq("author_role", "admin");
  if (repliesErr) throw new Error("Could not fetch replies");
  const replyIds = ((unreadReplies ?? []) as { id: string }[]).map((r) => r.id);
  if (replyIds.length === 0) return true;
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
  const { data: ticketRows, error: ticketErr } = await admin
    .from("support_tickets")
    .select("id")
    .eq("user_id", userId);
  if (ticketErr || !ticketRows) return 0;
  const ticketIds = new Set<string>(
    (ticketRows as { id: string }[]).map((t) => t.id),
  );
  if (ticketIds.size === 0) return 0;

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
