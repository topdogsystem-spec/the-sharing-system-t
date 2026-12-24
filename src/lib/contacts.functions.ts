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
