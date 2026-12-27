// Server functions for the member contact manager.
//
// Thin wrappers only: every handler delegates to `contacts.server.ts`. Each
// call is scoped to the signed-in member by requireSupabaseAuth, so one member
// can never read or edit another member's contacts.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  deleteContactById,
  getContactShareTarget,
  insertContact,
  loadContactManagerData,
  setContactStatusById,
  updateContactById,
} from "./contacts.server";
import {
  deleteContactOrderById,
  insertContactOrder,
  writeContactOrderInfo,
} from "./contact-orders.server";
import { isBeyondToday } from "./order-fields";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable();

const contactSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: optionalText(80),
  email: optionalText(200).refine(
    (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    { message: "Enter a valid email address" },
  ),
  phone: optionalText(40),
  addressLine1: optionalText(200),
  addressLine2: optionalText(200),
  city: optionalText(80),
  state: optionalText(80),
  postalCode: optionalText(20),
  notes: optionalText(2000),
  // A Life's Abundance rep ID, typed in when the contact is one of our reps.
  repId: optionalText(40),
  // Status flags: a client bought, a field rep is one of our own reps.
  isClient: z.boolean().optional(),
  isFieldRep: z.boolean().optional(),
});

const contactIdSchema = z.object({ contactId: z.string().uuid() });

/** All contacts for the signed-in member, with stats, score and history. */
export const getContactManagerData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const contacts = await loadContactManagerData(context.userId);
    return { contacts };
  });

export const createContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => contactSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { contact, error } = await insertContact(context.userId, data);
    if (error) return { ok: false as const, error };
    return { ok: true as const, contact };
  });

export const updateContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    contactSchema.extend({ contactId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { contactId, ...input } = data;
    const { contact, error } = await updateContactById(
      context.userId,
      contactId,
      input,
    );
    if (error) return { ok: false as const, error };
    return { ok: true as const, contact };
  });

/** Flip a contact's Client / Field Rep status from the top of their card. */
export const setContactStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    z
      .object({
        contactId: z.string().uuid(),
        isClient: z.boolean().optional(),
        isFieldRep: z.boolean().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { contactId, ...flags } = data;
    const { contact, error } = await setContactStatusById(
      context.userId,
      contactId,
      flags,
    );
    if (error) return { ok: false as const, error };
    return { ok: true as const, contact };
  });

export const deleteContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => contactIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { ok } = await deleteContactById(context.userId, data.contactId);
    return { ok };
  });

/** Resolve a contact id to the name the library should prefill when sharing. */
export const getContactShareTargetFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => contactIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    return getContactShareTarget(context.userId, data.contactId);
  });

/** Save the order details a member types in on a contact's Orders tab. */
export const saveContactOrderInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    z
      .object({
        contactId: z.string().uuid(),
        // A Life's Abundance Client ID # is up to eight digits, nothing else.
        clientId: z
          .string()
          .trim()
          .regex(/^\d{0,8}$/, "Client ID must be up to 8 digits")
          .optional()
          .nullable(),
        firstOrderDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .nullable(),
        // A last order cannot sit in the future. The helper allows a one-day
        // tolerance so a member east of UTC is not rejected for "today".
        lastOrderDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .refine(
            (value) =>
              !isBeyondToday(value, new Date().toISOString().slice(0, 10)),
            { message: "Last order date cannot be in the future" },
          )
          .optional()
          .nullable(),
        totalOrders: z.number().int().min(0).max(100000).optional().nullable(),
        autoship: z.boolean().optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { contactId, ...input } = data;
    const { ok, error } = await writeContactOrderInfo(
      context.userId,
      contactId,
      input,
    );
    if (!ok) return { ok: false as const, error: error ?? "unknown" };
    return { ok: true as const };
  });

/** Record one order (date + items) against a contact. */
export const addContactOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    z
      .object({
        contactId: z.string().uuid(),
        orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        items: z.string().trim().min(1).max(2000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { order, error } = await insertContactOrder(
      context.userId,
      data.contactId,
      { orderDate: data.orderDate, items: data.items },
    );
    if (error) return { ok: false as const, error };
    return { ok: true as const, order };
  });

export const deleteContactOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    z.object({ orderId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { ok } = await deleteContactOrderById(context.userId, data.orderId);
    return { ok };
  });
