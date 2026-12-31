// The calculator numbers the contact manager shows above the Calc Stats panel.
//
// Everything here is derived from the plan on file for a contact — the pets the
// member entered for them, or the ones the prospect saved inside a shared
// calculator — plus the public food-product sheet. The cost is computed with the
// same math the calculator and the printed feeding plan use, so the tiles never
// disagree with what the prospect was shown.

import { DAYS_PER_MONTH, calculateDailyCost } from "./calculator-math";
import { getSystemByGroup, normalizeSystemGroup } from "./nutritional-systems";
import { systemLabel } from "./contact-calculator";
import type { CalculatorPlan, PlanPet } from "./calculator-plan-schema";
import { computeCombinedOffers } from "@/hooks/useCombinedOffers";
import type { SheetData } from "@/hooks/useSheetData";

export type ContactCalcStats = {
  /** The foods the saved pets are on, in the order the pets were saved. */
  foods: string[];
  /** How many pets are saved in the calculator. */
  savedPets: number;
  /** Daily food cost for every saved pet, after the combined-bag savings. */
  dailyCost: number;
  monthlyCost: number;
  /** The brand the prospect compared against, or null when they did not. */
  brand: string | null;
  /** Whether the feeding plan has ever been printed. */
  printed: boolean;
};

/** Nothing saved yet — every tile reads empty. */
export const EMPTY_CALC_STATS: ContactCalcStats = {
  foods: [],
  savedPets: 0,
  dailyCost: 0,
  monthlyCost: 0,
  brand: null,
  printed: false,
};

/**
 * One pet's daily cost, priced from its own food system and bag size — the same
 * way the saved-pets panel prices it. Food plus supplement when the pet was
 * saved with the supplement, food only when it was not.
 */
function petDailyCost(pet: PlanPet, sheet: SheetData): number {
  const group = normalizeSystemGroup(pet.systemGroup);
  const system = getSystemByGroup(group);
  const sizes = sheet.getSizes(group);
  const supplements = sheet.getSupplementContainers(group);
  const price = sheet.getProductPrice(group);
  const sizeRow = sizes.find((s) => s.label === pet.size);

  const result = calculateDailyCost(
    pet.weight,
    pet.activityLevel,
    sizeRow?.kcalCup || system?.kcalCup || 458,
    sizeRow?.bagWeightLbs || system?.bagWeightLbs || 8,
    sizeRow?.bagPrice || system?.bagPrice || 26.25,
    price ? price.wholesalePrice : 0,
    pet.size,
    supplements,
    pet.productId ?? system?.productId,
  );
  if (!result) return 0;
  return pet.showSupplement ? result.dailyCost : result.foodDailyCost;
}

/**
 * The five Calc Stats tiles for one contact: the foods their saved pets are on,
 * how many pets are saved, what that food costs per day and per month once the
 * combined-bag savings are taken off, the brand they compared against, and
 * whether the plan has been printed.
 */
export function contactCalcStats(
  plan: CalculatorPlan | null | undefined,
  sheet: SheetData,
  printed: boolean,
): ContactCalcStats {
  const pets = plan?.pets ?? [];

  const foods: string[] = [];
  for (const pet of pets) {
    const label = systemLabel(pet.systemGroup);
    if (!foods.includes(label)) foods.push(label);
  }

  // Each pet priced on its own bag, then the combined-bag offers (two or more
  // pets on the same food sharing one larger bag) taken off — the same
  // "bundled feeding cost" the printed feeding plan shows.
  const perPetDaily = pets.reduce(
    (sum, pet) => sum + petDailyCost(pet, sheet),
    0,
  );
  const offers = computeCombinedOffers(pets, sheet);
  const savingsDaily = offers.reduce((sum, o) => sum + o.savingsDaily, 0);
  const savingsMonthly = offers.reduce((sum, o) => sum + o.savingsMonthly, 0);

  return {
    foods,
    savedPets: pets.length,
    dailyCost: Math.max(0, perPetDaily - savingsDaily),
    monthlyCost: Math.max(0, perPetDaily * DAYS_PER_MONTH - savingsMonthly),
    brand: plan?.compare?.brand?.trim() || null,
    printed,
  };
}
