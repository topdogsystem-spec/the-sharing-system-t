// Public server functions for the calculator "restore code" feature.
//
// Both are intentionally unauthenticated: the calculator is used by pet owners
// who are not members. The 8-character code is the credential — it is the only
// way to read a plan back, and the table behind it is not exposed to the API.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  calculatorPlanSchema,
  normalizePlanCode,
  PLAN_CODE_LENGTH,
} from "./calculator-plan-schema";
import {
  restoreCalculatorPlanRow,
  saveCalculatorPlanRow,
} from "./calculator-plans.server";
import { saveSharedPlanToContact } from "./contact-calculator.server";

/**
 * Saves the current calculator state and returns its restore code. When the
 * caller passes the code it already holds, that same plan is updated in place
 * and the code is returned unchanged.
 *
 * `shareToken` is the token of the bundle this calculator was opened from. When
 * that bundle was sent to a saved contact, the plan is also written back to
 * them, so the member sees the prospect's own pet in the contact manager.
 */
export const saveCalculatorPlan = createServerFn({ method: "POST" })
  .validator((data) =>
    z
      .object({
        plan: calculatorPlanSchema,
        code: z.string().max(32).nullish(),
        shareToken: z.string().max(64).nullish(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const normalized = data.code ? normalizePlanCode(data.code) : "";
    const existing = normalized.length === PLAN_CODE_LENGTH ? normalized : null;
    const saved = await saveCalculatorPlanRow(data.plan, existing);
    if (data.shareToken) {
      // A failed write-back must never cost the visitor their restore code.
      await saveSharedPlanToContact(data.shareToken, data.plan).catch(
        () => false,
      );
    }
    return saved;
  });

/** Restores a saved plan from its code. Returns null when no plan matches. */
export const restoreCalculatorPlan = createServerFn({ method: "POST" })
  .validator((data) =>
    z.object({ code: z.string().min(1).max(32) }).parse(data),
  )
  .handler(async ({ data }) => {
    const code = normalizePlanCode(data.code);
    if (code.length !== PLAN_CODE_LENGTH) return null;
    return restoreCalculatorPlanRow(code);
  });
