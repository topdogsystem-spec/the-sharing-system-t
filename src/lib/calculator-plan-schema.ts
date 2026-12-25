// Shared shape of a saved calculator plan (the "restore code" feature).
//
// A pet owner who is not a member can save everything they entered — their
// saved pets plus the current-brand comparison details — and get back a short
// code. Typing that code into the calculator later restores the whole plan on
// any device. This module is client-safe: the calculator builds a payload with
// these types and the server function validates it with the same schema.

import { z } from "zod";

/** One saved pet, mirroring the fields the feeding list stores. */
export const planPetSchema = z.object({
  petName: z.string().max(80),
  breed: z.string().max(80),
  age: z.string().max(40),
  sex: z.enum(["Male", "Female"]),
  weight: z.string().max(20),
  activityLevel: z.string().max(40),
  size: z.string().max(20),
  systemGroup: z.string().max(64),
  productId: z.number().optional(),
  showSupplement: z.boolean(),
});

/** The current-brand comparison fields, kept for the session in the calculator. */
export const planCompareSchema = z.object({
  brand: z.string().max(120),
  owner: z.string().max(120),
  calories: z.string().max(20),
  price: z.string().max(20),
  bagWeight: z.string().max(20),
});

export const calculatorPlanSchema = z.object({
  pets: z.array(planPetSchema).max(20),
  compare: planCompareSchema.optional(),
  savedAt: z.string().max(40).optional(),
});

export type PlanPet = z.infer<typeof planPetSchema>;
export type PlanCompare = z.infer<typeof planCompareSchema>;
export type CalculatorPlan = z.infer<typeof calculatorPlanSchema>;

/**
 * True when the comparison holds anything the member typed. A saved plan that
 * carries an all-blank comparison (a pet saved before any brand was entered)
 * must not be applied over values the member is working on.
 */
export function compareHasContent(
  compare: PlanCompare | null | undefined,
): boolean {
  if (!compare) return false;
  return (
    compare.brand.trim().length > 0 ||
    compare.owner.trim().length > 0 ||
    compare.calories.trim().length > 0 ||
    compare.price.trim().length > 0 ||
    compare.bagWeight.trim().length > 0
  );
}

/**
 * What saving returns. `updated` is true when an existing plan was refreshed in
 * place (the code is unchanged) rather than a new code being minted.
 */
export const savedPlanSchema = z.object({
  code: z.string().min(1).max(32),
  updated: z.boolean(),
});

export type SavedPlan = z.infer<typeof savedPlanSchema>;

/** Codes are 8 characters from an alphabet without look-alikes (no 0/O/1/I). */
export const PLAN_CODE_LENGTH = 8;

/** Strip spaces/dashes and upper-case, so "abcd-efgh" matches "ABCDEFGH". */
export function normalizePlanCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

/** Display form: ABCD-EFGH (easier to read off a printed sheet). */
export function formatPlanCode(raw: string): string {
  const code = normalizePlanCode(raw);
  if (code.length !== PLAN_CODE_LENGTH) return code;
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
