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

/** Saves the current calculator state and returns its restore code. */
export const saveCalculatorPlan = createServerFn({ method: "POST" })
  .validator((data) => calculatorPlanSchema.parse(data))
  .handler(async ({ data }) => {
    const code = await saveCalculatorPlanRow(data);
    return { code };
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
