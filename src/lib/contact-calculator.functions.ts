// Server functions for a contact's calculator plan.
//
// `getSharedCalculatorPlan` is deliberately unauthenticated: the calculator is
// used by pet owners who are not members, and the share token is the
// credential — it is the same token that already opens the shared page. It
// returns only the plan (pet details the member entered), never contact data.
//
// `saveContactCalculatorPlan` is the member's own write, scoped to their
// account by requireSupabaseAuth.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { calculatorPlanSchema } from "./calculator-plan-schema";
import {
  loadSharedCalculatorPlan,
  writeContactCalculatorPlan,
} from "./contact-calculator.server";

/** The plan a shared calculator should open with. Null when there is none. */
export const getSharedCalculatorPlan = createServerFn({ method: "POST" })
  .validator((data) =>
    z.object({ token: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data }) => loadSharedCalculatorPlan(data.token));

/** Saves the pet a member entered for a prospect from the Calc Stats tab. */
export const saveContactCalculatorPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        contactId: z.string().uuid(),
        plan: calculatorPlanSchema,
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { ok, error } = await writeContactCalculatorPlan(
      context.userId,
      data.contactId,
      data.plan,
      "member",
    );
    if (!ok) return { ok: false as const, error: error ?? "unknown" };
    return { ok: true as const };
  });
