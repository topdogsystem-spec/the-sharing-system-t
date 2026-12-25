// The calculator plan attached to a saved contact.
//
// A plan reaches a contact two ways:
//   - the member fills in the pet (and the current-brand comparison) on the
//     prospect's behalf, from the Calc Stats tab of the contact manager;
//   - the prospect saves their own pet inside a calculator shared to them,
//     which writes the plan back to the same contact.
//
// Client-safe: the panel builds a plan from its form and the server validates
// the very same shape with `calculatorPlanSchema`.

import { ACTIVITY_LABELS } from "./calculator-math";
import {
  NUTRITIONAL_SYSTEMS,
  getSystemByGroup,
  normalizeSystemGroup,
} from "./nutritional-systems";
import type {
  CalculatorPlan,
  PlanCompare,
  PlanPet,
} from "./calculator-plan-schema";

/** The Pages library id of the calculator, so a share can carry it. */
export const CALCULATOR_PAGE_ID = "calculator";

/** Who wrote the plan last. */
export type CalculatorPlanAuthor = "member" | "prospect";

export type ContactCalculatorRecord = {
  plan: CalculatorPlan;
  updatedBy: CalculatorPlanAuthor;
  savedAt: string;
};

/** The bag sizes the calculator offers. */
export const BAG_SIZES = ["Small", "Medium", "Large", "XL"] as const;

/** The activity levels the calculator offers, in its own words. */
export const ACTIVITY_OPTIONS = [
  { value: "active", label: ACTIVITY_LABELS["active"] },
  { value: "typical", label: ACTIVITY_LABELS["typical"] },
  { value: "inactive", label: ACTIVITY_LABELS["inactive"] },
  { value: "overweight", label: ACTIVITY_LABELS["overweight"] },
];

/** The food systems the calculator can price, for the system picker. */
export const SYSTEM_OPTIONS = NUTRITIONAL_SYSTEMS.map((system) => ({
  value: system.group,
  label: system.shortName,
}));

/** What the member types into the Calc Stats form. */
export type CalculatorDraft = {
  petName: string;
  breed: string;
  age: string;
  sex: "Male" | "Female";
  weight: string;
  activityLevel: string;
  size: string;
  systemGroup: string;
  showSupplement: boolean;
  compareBrand: string;
  compareOwner: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
};

/** A blank form, ready for a prospect with no plan yet. */
export function blankCalculatorDraft(): CalculatorDraft {
  return {
    petName: "",
    breed: "",
    age: "",
    sex: "Female",
    weight: "",
    activityLevel: "typical",
    size: "Medium",
    systemGroup: NUTRITIONAL_SYSTEMS[0]?.group ?? "all_life_stage",
    showSupplement: true,
    compareBrand: "",
    compareOwner: "",
    compareCalories: "",
    comparePrice: "",
    compareBagWeight: "",
  };
}

/** The form, filled from the plan already on file (the first pet). */
export function draftFromPlan(
  plan: CalculatorPlan | null | undefined,
): CalculatorDraft {
  const blank = blankCalculatorDraft();
  if (!plan) return blank;
  const pet = plan.pets[0];
  const compare = plan.compare;
  return {
    petName: pet?.petName ?? blank.petName,
    breed: pet?.breed ?? blank.breed,
    age: pet?.age ?? blank.age,
    sex: pet?.sex ?? blank.sex,
    weight: pet?.weight ?? blank.weight,
    activityLevel: pet?.activityLevel || blank.activityLevel,
    size: pet?.size || blank.size,
    systemGroup: pet?.systemGroup || blank.systemGroup,
    showSupplement: pet?.showSupplement ?? blank.showSupplement,
    compareBrand: compare?.brand ?? "",
    compareOwner: compare?.owner ?? "",
    compareCalories: compare?.calories ?? "",
    comparePrice: compare?.price ?? "",
    compareBagWeight: compare?.bagWeight ?? "",
  };
}

const trimmed = (value: string) => value.trim();

/** True when the member has filled in enough for the calculator to price it. */
export function draftIsComplete(draft: CalculatorDraft): boolean {
  return trimmed(draft.petName).length > 0 && Number(draft.weight) > 0;
}

/**
 * Builds the plan to save from the form.
 *
 * The pet is added to whatever is already on file rather than replacing it, so
 * a second pet entered by the member — or a pet the prospect saved themselves —
 * is never thrown away. A pet with the same name is updated in place. Returns
 * null when the form has no name or no usable weight.
 */
export function planFromDraft(
  draft: CalculatorDraft,
  existing?: CalculatorPlan | null,
): CalculatorPlan | null {
  if (!draftIsComplete(draft)) return null;

  const pet: PlanPet = {
    petName: trimmed(draft.petName),
    breed: trimmed(draft.breed),
    age: trimmed(draft.age),
    sex: draft.sex,
    weight: trimmed(draft.weight),
    activityLevel: draft.activityLevel,
    size: draft.size,
    systemGroup: normalizeSystemGroup(draft.systemGroup),
    showSupplement: draft.showSupplement,
  };

  const kept = (existing?.pets ?? []).filter(
    (p) => p.petName.trim().toLowerCase() !== pet.petName.toLowerCase(),
  );

  const compare: PlanCompare = {
    brand: trimmed(draft.compareBrand),
    owner: trimmed(draft.compareOwner),
    calories: trimmed(draft.compareCalories),
    price: trimmed(draft.comparePrice),
    bagWeight: trimmed(draft.compareBagWeight),
  };
  const hasCompare = Object.values(compare).some((value) => value.length > 0);

  return {
    pets: [...kept, pet],
    // Blank comparison fields keep whatever the prospect already saved.
    compare: hasCompare ? compare : existing?.compare,
    savedAt: new Date().toISOString(),
  };
}

/** "45 lb · Typical (Adult) · Medium bag · All Stage Food · with supplement" */
export function petSummary(pet: PlanPet): string {
  const parts: string[] = [];
  if (trimmed(pet.weight)) parts.push(`${trimmed(pet.weight)} lb`);
  const activity = ACTIVITY_LABELS[pet.activityLevel];
  if (activity) parts.push(activity);
  if (trimmed(pet.size)) parts.push(`${trimmed(pet.size)} bag`);
  parts.push(systemLabel(pet.systemGroup));
  parts.push(pet.showSupplement ? "with supplement" : "food only");
  return parts.join(" · ");
}

/** The short name of a food system, e.g. "All Stage Food". */
export function systemLabel(group: string | null | undefined): string {
  return (
    getSystemByGroup(normalizeSystemGroup(group ?? ""))?.shortName ?? "Food"
  );
}

/** One pet as a comparable string, so two plans can be compared field by field. */
function petKey(pet: PlanPet): string {
  return [
    pet.petName,
    pet.breed,
    pet.age,
    pet.sex,
    pet.weight,
    pet.activityLevel,
    pet.size,
    pet.systemGroup,
    pet.productId ?? "",
    pet.showSupplement ? "1" : "0",
  ].join("|");
}

/**
 * True when two plans hold the same pets and the same comparison.
 *
 * Used to skip a write that would change nothing: re-saving an unchanged plan
 * would bump its timestamp and flip "Saved by the prospect" to "Entered by you".
 */
export function samePlanContent(a: CalculatorPlan, b: CalculatorPlan): boolean {
  const compareA = a.compare;
  const compareB = b.compare;
  const sameCompare =
    (compareA?.brand ?? "") === (compareB?.brand ?? "") &&
    (compareA?.owner ?? "") === (compareB?.owner ?? "") &&
    (compareA?.calories ?? "") === (compareB?.calories ?? "") &&
    (compareA?.price ?? "") === (compareB?.price ?? "") &&
    (compareA?.bagWeight ?? "") === (compareB?.bagWeight ?? "");
  if (!sameCompare) return false;
  if (a.pets.length !== b.pets.length) return false;
  return a.pets.every((pet, i) => petKey(pet) === petKey(b.pets[i]));
}

/** "Compared with Purina Pro Plan · $54.99/bag · 380 kcal/cup" */
export function compareSummary(
  compare: PlanCompare | undefined,
): string | null {
  if (!compare) return null;
  const parts: string[] = [];
  if (trimmed(compare.brand))
    parts.push(`Compared with ${trimmed(compare.brand)}`);
  if (trimmed(compare.price)) parts.push(`$${trimmed(compare.price)}/bag`);
  if (trimmed(compare.calories))
    parts.push(`${trimmed(compare.calories)} kcal/cup`);
  if (trimmed(compare.bagWeight))
    parts.push(`${trimmed(compare.bagWeight)} lb bag`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** "Saved by the prospect" / "Entered by you" — who wrote the plan last. */
export function authorLabel(updatedBy: CalculatorPlanAuthor): string {
  return updatedBy === "prospect" ? "Saved by the prospect" : "Entered by you";
}
