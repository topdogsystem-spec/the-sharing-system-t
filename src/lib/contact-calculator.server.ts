// Server-only data layer for a contact's calculator plan.
//
// The member's own reads and writes go through the admin client scoped to the
// member's user_id (the same pattern as the rest of the contact manager). The
// prospect's write-back is authorised by the share token instead: a token that
// belongs to a bundle attributed to a contact is the credential, exactly like
// the token that lets them read the shared page.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  calculatorPlanSchema,
  type CalculatorPlan,
} from "./calculator-plan-schema";
import type {
  CalculatorPlanAuthor,
  ContactCalculatorRecord,
} from "./contact-calculator";

type PlanRow = {
  contact_id: string;
  plan: unknown;
  updated_by: string | null;
  saved_at: string;
};

type BundleOwnerRow = {
  user_id: string;
  contact_id: string | null;
};

const authorOf = (raw: string | null): CalculatorPlanAuthor =>
  raw === "prospect" ? "prospect" : "member";

/** Every contact's plan for one member, keyed by contact id. */
export async function loadCalculatorPlansByContact(
  userId: string,
): Promise<Map<string, ContactCalculatorRecord>> {
  const byContact = new Map<string, ContactCalculatorRecord>();
  const { data, error } = await supabaseAdmin
    .from("contact_calculator_plans")
    .select("contact_id, plan, updated_by, saved_at")
    .eq("user_id", userId);
  if (error) return byContact;

  for (const row of (data ?? []) as PlanRow[]) {
    const parsed = calculatorPlanSchema.safeParse(row.plan);
    if (!parsed.success) continue;
    byContact.set(row.contact_id, {
      plan: parsed.data,
      updatedBy: authorOf(row.updated_by),
      savedAt: row.saved_at,
    });
  }
  return byContact;
}

/** Writes a contact's plan. The contact must belong to `userId`. */
export async function writeContactCalculatorPlan(
  userId: string,
  contactId: string,
  plan: CalculatorPlan,
  updatedBy: CalculatorPlanAuthor,
): Promise<{ ok: boolean; error: string | null }> {
  const { data: owned } = await supabaseAdmin
    .from("contacts")
    .select("id")
    .eq("id", contactId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!owned) return { ok: false, error: "not_found" };

  const now = new Date().toISOString();
  const { error } = await supabaseAdmin.from("contact_calculator_plans").upsert(
    {
      contact_id: contactId,
      user_id: userId,
      plan,
      updated_by: updatedBy,
      saved_at: now,
      updated_at: now,
    },
    { onConflict: "contact_id" },
  );
  if (error) return { ok: false, error: error.message };
  return { ok: true, error: null };
}

/** The bundle a share token belongs to, when it is attributed to a contact. */
async function contactForToken(token: string): Promise<BundleOwnerRow | null> {
  const { data } = await supabaseAdmin
    .from("share_bundles")
    .select("user_id, contact_id")
    .eq("token", token)
    .maybeSingle();
  const row = data as BundleOwnerRow | null;
  if (!row?.user_id || !row.contact_id) return null;
  return row;
}

/**
 * The plan to load into a shared calculator: whatever the contact's plan holds
 * right now. Null when the token is unknown or was never sent to a contact.
 */
export async function loadSharedCalculatorPlan(
  token: string,
): Promise<CalculatorPlan | null> {
  const bundle = await contactForToken(token);
  if (!bundle?.contact_id) return null;

  const { data } = await supabaseAdmin
    .from("contact_calculator_plans")
    .select("plan")
    .eq("contact_id", bundle.contact_id)
    .maybeSingle();
  const parsed = calculatorPlanSchema.safeParse(
    (data as { plan?: unknown } | null)?.plan,
  );
  return parsed.success ? parsed.data : null;
}

/**
 * A prospect saved their pet inside a shared calculator: write it back to the
 * contact the link was sent to, so the member sees it in Calc Stats.
 */
export async function saveSharedPlanToContact(
  token: string,
  plan: CalculatorPlan,
): Promise<boolean> {
  const bundle = await contactForToken(token);
  if (!bundle?.contact_id) return false;
  const { ok } = await writeContactCalculatorPlan(
    bundle.user_id,
    bundle.contact_id,
    plan,
    "prospect",
  );
  return ok;
}

/**
 * Stamps the contact's plan as printed, so the contact manager can show a Yes
 * on the Print Plan tile. The contact must belong to `userId`.
 */
export async function markContactPlanPrinted(
  userId: string,
  contactId: string,
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("contacts")
    .update({ plan_printed_at: new Date().toISOString() })
    .eq("id", contactId)
    .eq("user_id", userId)
    .select("id");
  if (error) return false;
  return (data ?? []).length > 0;
}

/**
 * The prospect printed the plan from a shared calculator: stamp the contact the
 * link was sent to. The share token is the credential, exactly as it is for the
 * plan write-back above.
 */
export async function markSharedPlanPrinted(token: string): Promise<boolean> {
  const bundle = await contactForToken(token);
  if (!bundle?.contact_id) return false;
  return markContactPlanPrinted(bundle.user_id, bundle.contact_id);
}
