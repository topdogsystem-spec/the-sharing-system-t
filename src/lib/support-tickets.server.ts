// Server-only data layer for the support-ticket CRUD: the SupportTicketRow
// type, createSupportTicket, getAllSupportTickets (admin), and getUserTickets
// (member). Split out of support.server.ts so it can grow without the parent
// file getting too large.
//
// All reads/writes use the admin client (bypasses RLS) — only reached after
// the calling server function has verified the caller's identity via
// requireSupabaseAuth, and all queries are scoped to the caller's user_id
// (or verified as admin before any cross-user read).

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { byLatestActivity, latestActivityAt } from "./support-activity";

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
  category: string;
  status: SupportTicketStatus;
  assignedTo: string | null; // admin user_id
  assignedToName: string | null; // resolved admin display name
  createdAt: string;
  updatedAt: string;
  /** Latest of the ticket's created/updated time and its newest reply, so a
   *  member follow-up lifts the ticket back to the top of the admin list. */
  lastActivityAt: string;
  authorName: string; // the user who submitted the ticket
  authorEmail: string;
  replyCount: number;
  unreadReplyCount: number;
  userAcknowledged: boolean; // member confirmed a resolved ticket (thumbs up)
  userReplyCount?: number; // admin view: count of member follow-up replies
  participantAdminNames: string[]; // admins who have replied (excl. assigned)
};

/** Create a support ticket from the Contact Us form. */
export async function createSupportTicket(input: {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  subject: string;
  message: string;
  category: string;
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
    category: input.category || "general",
    status: "new",
  });
  if (error) throw new Error("Could not create support ticket");
  void data;
  return "ok";
}

/** All tickets across all users, with assignee name and reply counts. */
export async function getAllSupportTickets(): Promise<SupportTicketRow[]> {
  const admin = supabaseAdmin;
  const [ticketsRes, profilesRes, repliesRes] = await Promise.all([
    admin.from("support_tickets").select("*"),
    admin.from("profiles").select("id, first_name, last_name"),
    admin
      .from("support_replies")
      .select("ticket_id, author_role, author_id, created_at"),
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
  // Newest reply per ticket — a member follow-up is what should lift a ticket
  // back up the list.
  const lastReplyAtByTicket = new Map<string, string>();
  for (const r of (repliesRes.data ?? []) as {
    ticket_id: string;
    author_role: string;
    author_id: string;
    created_at: string;
  }[]) {
    replyCountByTicket.set(
      r.ticket_id,
      (replyCountByTicket.get(r.ticket_id) ?? 0) + 1,
    );
    lastReplyAtByTicket.set(
      r.ticket_id,
      latestActivityAt(lastReplyAtByTicket.get(r.ticket_id), r.created_at),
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
    category: string | null;
    status: string;
    assigned_to: string | null;
    user_acknowledged: boolean | null;
    created_at: string;
    updated_at: string;
  }[];

  return (
    rows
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
          category: r.category ?? "general",
          status: (r.status === "assigned" || r.status === "resolved"
            ? r.status
            : "new") as SupportTicketStatus,
          assignedTo: r.assigned_to ?? null,
          assignedToName: r.assigned_to
            ? (nameById.get(r.assigned_to) ?? null)
            : null,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          lastActivityAt: latestActivityAt(
            r.created_at,
            r.updated_at,
            lastReplyAtByTicket.get(r.id),
          ),
          authorName: nameById.get(r.user_id) ?? "Unknown",
          authorEmail: r.email,
          replyCount: replyCountByTicket.get(r.id) ?? 0,
          unreadReplyCount: 0,
          userAcknowledged: r.user_acknowledged ?? false,
          userReplyCount: userReplyCountByTicket.get(r.id) ?? 0,
          participantAdminNames: participantNames,
        };
      })
      // Newest activity first: a member follow-up moves its ticket to the top.
      .sort(byLatestActivity)
  );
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
        .select("id, ticket_id, author_role, created_at")
        .in("ticket_id", ticketIds)
    : {
        data: [] as {
          id: string;
          ticket_id: string;
          author_role: string;
          created_at: string;
        }[],
        error: null,
      };

  const replies = (repliesRes.data ?? []) as {
    id: string;
    ticket_id: string;
    author_role: string;
    created_at: string;
  }[];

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

  const replyCountByTicket = new Map<string, number>();
  const unreadAdminByTicket = new Map<string, number>();
  const lastReplyAtByTicket = new Map<string, string>();
  for (const r of replies) {
    replyCountByTicket.set(
      r.ticket_id,
      (replyCountByTicket.get(r.ticket_id) ?? 0) + 1,
    );
    lastReplyAtByTicket.set(
      r.ticket_id,
      latestActivityAt(lastReplyAtByTicket.get(r.ticket_id), r.created_at),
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
    category: string | null;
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
      category: r.category ?? "general",
      status: (r.status === "assigned" || r.status === "resolved"
        ? r.status
        : "new") as SupportTicketStatus,
      assignedTo: r.assigned_to ?? null,
      assignedToName: null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      lastActivityAt: latestActivityAt(
        r.created_at,
        r.updated_at,
        lastReplyAtByTicket.get(r.id),
      ),
      authorName:
        [r.first_name, r.last_name].filter(Boolean).join(" ") || "Unknown",
      authorEmail: r.email,
      replyCount: replyCountByTicket.get(r.id) ?? 0,
      unreadReplyCount: unreadAdminByTicket.get(r.id) ?? 0,
      userAcknowledged: r.user_acknowledged ?? false,
      participantAdminNames: [],
    }))
    .sort(byLatestActivity);
}
