// Builds the plan pet for the calculator's "Save This Pet" action, validating
// the fields the calculator holds. Every field is mandatory: the pet can't be
// saved until name, breed, age, sex, weight, activity level and bag size are
// all filled in. Returns null — after telling the member what is missing —
// when the pet can't be saved.

import { toast } from "sonner";
import type { PlanPet } from "@/lib/calculator-plan-schema";

export type PlanPetDraft = {
  petName: string;
  breed: string;
  age: string;
  /** Empty until the member picks one — sex has no default. */
  sex: "" | "Male" | "Female";
  weight: string;
  activityLevel: string;
  size: string;
  systemGroup?: string;
  productId?: number;
  showSupplement: boolean;
};

/** Every field the Save This Pet panel requires, in display order. */
export type PlanPetField =
  "petName" | "breed" | "age" | "sex" | "weight" | "activityLevel" | "size";

export const PLAN_PET_FIELD_LABELS: Record<PlanPetField, string> = {
  petName: "Pet's name",
  breed: "Breed",
  age: "Age",
  sex: "Sex",
  weight: "Weight",
  activityLevel: "Activity level",
  size: "Bag size",
};

/** Fields still empty — every one of them is mandatory before a pet can save. */
export function missingPlanPetFields(draft: PlanPetDraft): PlanPetField[] {
  const missing: PlanPetField[] = [];
  if (!draft.petName.trim()) missing.push("petName");
  if (!draft.breed.trim()) missing.push("breed");
  if (!draft.age.trim()) missing.push("age");
  if (draft.sex !== "Male" && draft.sex !== "Female") missing.push("sex");
  const weightNum = parseFloat(draft.weight);
  if (isNaN(weightNum) || weightNum <= 0) missing.push("weight");
  if (!draft.activityLevel) missing.push("activityLevel");
  if (!draft.size) missing.push("size");
  return missing;
}

export function buildPlanPet(draft: PlanPetDraft): PlanPet | null {
  const missing = missingPlanPetFields(draft);
  if (missing.length > 0) {
    const labels = missing.map((field) => PLAN_PET_FIELD_LABELS[field]);
    toast.error(
      labels.length === 1
        ? `${labels[0]} is required.`
        : `Please complete: ${labels.join(", ")}.`,
    );
    return null;
  }
  return {
    petName: draft.petName.trim(),
    breed: draft.breed.trim(),
    age: draft.age.trim(),
    sex: draft.sex as "Male" | "Female",
    weight: draft.weight,
    activityLevel: draft.activityLevel,
    size: draft.size,
    systemGroup: draft.systemGroup ?? "all_life_stage",
    productId: draft.productId,
    showSupplement: draft.showSupplement,
  };
}
