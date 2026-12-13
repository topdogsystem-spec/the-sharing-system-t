// Builds the plan pet for the calculator's "Save This Pet" action, validating
// the fields the calculator holds. Returns null — after telling the member what
// is missing — when the pet can't be saved.

import { toast } from "sonner";
import type { PlanPet } from "@/lib/calculator-plan-schema";

export type PlanPetDraft = {
  petName: string;
  breed: string;
  age: string;
  sex: "Male" | "Female";
  weight: string;
  activityLevel: string;
  size: string;
  systemGroup?: string;
  productId?: number;
  showSupplement: boolean;
};

export function buildPlanPet(draft: PlanPetDraft): PlanPet | null {
  const petName = draft.petName.trim();
  if (!petName) {
    toast.error("Pet name is required.");
    return null;
  }
  const weightNum = parseFloat(draft.weight);
  if (isNaN(weightNum) || weightNum <= 0) {
    toast.error("Enter your dog's weight.");
    return null;
  }
  if (!draft.activityLevel) {
    toast.error("Select an activity level.");
    return null;
  }
  return {
    petName,
    breed: draft.breed.trim(),
    age: draft.age.trim(),
    sex: draft.sex,
    weight: draft.weight,
    activityLevel: draft.activityLevel,
    size: draft.size,
    systemGroup: draft.systemGroup ?? "all_life_stage",
    productId: draft.productId,
    showSupplement: draft.showSupplement,
  };
}
