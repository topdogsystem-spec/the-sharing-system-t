// Server-only helpers for the support-extras features: per-admin chat
// color preference, editing admin chat messages, and editing support
// replies. Reached only after the calling server function has verified
// the caller's identity via requireSupabaseAuth.

import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Re-export the shared palette so server code can reference it without
// duplicating the list (the canonical definition lives in support-shared.ts).
export { CHAT_COLOR_PALETTE } from "@/lib/support-shared";

/** Validate that a color value is either null or a 7-char hex string from
 *  the palette. Prevents arbitrary CSS injection through the column. */
export function normalizeChatColor(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const v = raw.trim();
  if (!v) return null;
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  return null;
}

/** Get the calling admin's chat bubble color preference. */
export async function getMyChatColor(userId: string): Promise<string | null> {
  const admin = supabaseAdmin;
  const { data, error } = await admin
    .from("profiles")
    .select("chat_color")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return normalizeChatColor((data as { chat_color: string | null }).chat_color);
}

/** Save the calling admin's chat bubble color preference. */
export async function setMyChatColor(
  userId: string,
  color: string | null,
): Promise<boolean> {
  const admin = supabaseAdmin;
  const { error } = await admin
    .from("profiles")
    .update({ chat_color: normalizeChatColor(color) })
    .eq("id", userId);
  if (error) throw new Error("Could not save chat color");
  return true;
}

/** Edit an admin chat message. Only the original author may edit. */
export async function editChatMessage(
  userId: string,
  messageId: string,
  body: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  // Verify ownership.
  const { data: msg, error: readErr } = await admin
    .from("admin_chat_messages")
    .select("author_id")
    .eq("id", messageId)
    .maybeSingle();
  if (readErr || !msg) throw new Error("Message not found");
  if ((msg as { author_id: string }).author_id !== userId) {
    throw new Error("You can only edit your own messages");
  }
  const { error } = await admin
    .from("admin_chat_messages")
    .update({
      body,
      edited_at: new Date().toISOString(),
    })
    .eq("id", messageId);
  if (error) throw new Error("Could not edit message");
  return true;
}

/** Edit a support reply. Only the original author may edit their own
 *  reply (admin edits admin replies, user edits user replies). Resolution
 *  replies cannot be edited. */
export async function editSupportReply(
  userId: string,
  replyId: string,
  body: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  const { data: reply, error: readErr } = await admin
    .from("support_replies")
    .select("author_id, is_resolution")
    .eq("id", replyId)
    .maybeSingle();
  if (readErr || !reply) throw new Error("Reply not found");
  const row = reply as { author_id: string; is_resolution: boolean | null };
  if (row.author_id !== userId) {
    throw new Error("You can only edit your own replies");
  }
  if (row.is_resolution) {
    throw new Error("Resolution messages cannot be edited");
  }
  const { error } = await admin
    .from("support_replies")
    .update({
      body,
      edited_at: new Date().toISOString(),
    })
    .eq("id", replyId);
  if (error) throw new Error("Could not edit reply");
  return true;
}

/** Delete an admin chat message. Only the original author may delete. */
export async function deleteChatMessage(
  userId: string,
  messageId: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  // Verify ownership.
  const { data: msg, error: readErr } = await admin
    .from("admin_chat_messages")
    .select("author_id")
    .eq("id", messageId)
    .maybeSingle();
  if (readErr || !msg) throw new Error("Message not found");
  if ((msg as { author_id: string }).author_id !== userId) {
    throw new Error("You can only delete your own messages");
  }
  const { error } = await admin
    .from("admin_chat_messages")
    .delete()
    .eq("id", messageId);
  if (error) throw new Error("Could not delete message");
  return true;
}
