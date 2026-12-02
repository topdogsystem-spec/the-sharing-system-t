// Server-only data layer for the member-facing support follow-ups.
//
// addUserReply — a member posts a follow-up reply to their own ticket
//   (stored in support_replies with author_role = 'user'). If the ticket
//   was resolved, it reopens to "assigned" so the admin sees the follow-up.
// acknowledgeTicket — a member thumbs-up a resolved ticket to confirm it is
//   closed (sets user_acknowledged = true).
//
// Both verify the ticket belongs to the caller before mutating.

import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** A member posts a follow-up reply to their own ticket. Inserts a row with
 *  author_role = 'user' and bumps the ticket's updated_at so admins see it.
 *  Reopens the ticket to "assigned" if it was resolved (unless the member is
 *  acknowledging it). */
export async function addUserReply(
  userId: string,
  ticketId: string,
  body: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  // Verify the ticket belongs to the caller.
  const { data: ticket, error: ticketErr } = await admin
    .from("support_tickets")
    .select("id, user_id, status")
    .eq("id", ticketId)
    .maybeSingle();
  if (ticketErr || !ticket || ticket.user_id !== userId) {
    throw new Error("Ticket not found");
  }
  const { error: replyErr } = await admin.from("support_replies").insert({
    ticket_id: ticketId,
    author_id: userId,
    author_role: "user",
    body,
  });
  if (replyErr) throw new Error("Could not post reply");
  // If the ticket was resolved, reopen it so admins see the follow-up.
  const update: {
    updated_at: string;
    status?: string;
    user_acknowledged?: boolean;
  } = { updated_at: new Date().toISOString() };
  if (ticket.status === "resolved") {
    update.status = "assigned";
    update.user_acknowledged = false;
  }
  const { error: updErr } = await admin
    .from("support_tickets")
    .update(update)
    .eq("id", ticketId);
  if (updErr) throw new Error("Could not update ticket");
  return true;
}

/** A member acknowledges a ticket with a thumbs-up, confirming it is
 *  answered sufficiently. Sets user_acknowledged = true. Allowed once an
 *  admin has replied (status "assigned" or "resolved"); acknowledging an
 *  "assigned" ticket also resolves it so the loop closes from the user's
 *  side without waiting on the admin. */
export async function acknowledgeTicket(
  userId: string,
  ticketId: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  const { data: ticket, error: ticketErr } = await admin
    .from("support_tickets")
    .select("id, user_id, status, user_acknowledged")
    .eq("id", ticketId)
    .maybeSingle();
  if (ticketErr || !ticket || ticket.user_id !== userId) {
    throw new Error("Ticket not found");
  }
  if (ticket.status === "new" && !ticket.user_acknowledged) {
    throw new Error("Ticket has not been answered yet");
  }
  const update: {
    user_acknowledged: boolean;
    updated_at: string;
    status?: string;
  } = {
    user_acknowledged: true,
    updated_at: new Date().toISOString(),
  };
  // If the admin only replied (assigned) but never resolved, the member
  // confirming it's answered closes the ticket as resolved.
  if (ticket.status === "assigned") {
    update.status = "resolved";
  }
  const { error } = await admin
    .from("support_tickets")
    .update(update)
    .eq("id", ticketId);
  if (error) throw new Error("Could not acknowledge ticket");
  return true;
}
