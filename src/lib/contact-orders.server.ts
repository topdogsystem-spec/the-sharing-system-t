// Server-only data layer for the Orders tab of the member contact manager.
//
// Two things live here:
//   - the order details a member types in per contact (client number, first and
//     last order dates, how many orders, autoship), stored on the contact row;
//   - the dated log of individual orders they record by hand.
//
// Every query is scoped to the calling member's user_id. This module is only
// reached from server functions that have already verified the caller with
// requireSupabaseAuth.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { ContactOrder } from "./contact-types";

type OrderRow = {
  id: string;
  contact_id: string;
  order_date: string;
  items: string | null;
  created_at: string;
};

/** A Postgres `date` arrives as "YYYY-MM-DD"; keep only that part. */
const dateOnly = (value: string | null): string | null =>
  value ? value.slice(0, 10) : null;

const blankToNull = (value?: string | null): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed : null;
};

export function mapOrderRow(row: OrderRow): ContactOrder {
  return {
    id: row.id,
    orderDate: dateOnly(row.order_date) ?? "",
    items: row.items ?? "",
    createdAt: row.created_at,
  };
}

/**
 * Every hand-recorded order for a member, grouped by contact id and newest
 * first, so the contact manager can attach them in one round trip.
 */
export async function loadOrdersByContact(
  userId: string,
): Promise<Map<string, ContactOrder[]>> {
  const { data } = await supabaseAdmin
    .from("contact_orders")
    .select("id, contact_id, order_date, items, created_at")
    .eq("user_id", userId)
    .order("order_date", { ascending: false });
  const byContact = new Map<string, ContactOrder[]>();
  for (const row of (data ?? []) as OrderRow[]) {
    const list = byContact.get(row.contact_id) ?? [];
    list.push(mapOrderRow(row));
    byContact.set(row.contact_id, list);
  }
  return byContact;
}

/** The order details a member types in on a contact's Orders tab. */
export type ContactOrderInfoInput = {
  clientId?: string | null;
  firstOrderDate?: string | null;
  lastOrderDate?: string | null;
  totalOrders?: number | null;
  autoship?: boolean | null;
};

/**
 * Save the hand-entered order details for one contact. Every field is written
 * as sent (a cleared field clears the column), so the Orders tab is the single
 * source of truth for these numbers.
 */
export async function writeContactOrderInfo(
  userId: string,
  contactId: string,
  input: ContactOrderInfoInput,
): Promise<{ ok: boolean; error: string | null }> {
  const { data, error } = await supabaseAdmin
    .from("contacts")
    .update({
      client_id: blankToNull(input.clientId),
      first_order_date: blankToNull(input.firstOrderDate),
      last_order_date: blankToNull(input.lastOrderDate),
      total_orders: input.totalOrders ?? null,
      autoship: input.autoship ?? null,
    })
    .eq("id", contactId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "not_found" };
  return { ok: true, error: null };
}

/** Record one order (date + items) against a contact the caller owns. */
export async function insertContactOrder(
  userId: string,
  contactId: string,
  input: { orderDate: string; items: string },
): Promise<{ order: ContactOrder | null; error: string | null }> {
  const { data: owned } = await supabaseAdmin
    .from("contacts")
    .select("id")
    .eq("id", contactId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!owned) return { order: null, error: "not_found" };

  const { data, error } = await supabaseAdmin
    .from("contact_orders")
    .insert({
      contact_id: contactId,
      user_id: userId,
      order_date: input.orderDate,
      items: input.items.trim(),
    })
    .select("id, contact_id, order_date, items, created_at")
    .single();
  if (error) return { order: null, error: error.message };
  return { order: mapOrderRow(data as OrderRow), error: null };
}

export async function deleteContactOrderById(
  userId: string,
  orderId: string,
): Promise<{ ok: boolean }> {
  const { error } = await supabaseAdmin
    .from("contact_orders")
    .delete()
    .eq("id", orderId)
    .eq("user_id", userId);
  return { ok: !error };
}
