// Combined-bag optimization offers for the saved-pet list.
//
// Groups dogs by the nutritional system they're on. For each group of 2+ dogs
// eating the SAME food, it evaluates the available bag sizes and picks the best
// shared bag that saves money over each dog buying individually. Returns an
// array of offers (one per qualifying food group) so multiple suggestions are
// displayed when dogs are split across different foods.

import { useMemo } from "react";
import { calculateDailyCost, recommendSize } from "@/lib/calculator-math";
import type { SheetData } from "@/hooks/useSheetData";
import { normalizeSystemGroup } from "@/lib/nutritional-systems";

export type CombinedOffer = {
  sizeLabel: string;
  bagWeight: number | undefined;
  totalWeightLbs: number;
  perDogDaily: number;
  perDogMonthly: number;
  combinedDaily: number;
  combinedMonthly: number;
  savingsDaily: number;
  savingsMonthly: number;
  autoshipDays: number;
  isCheaper: boolean;
  groupSize: number;
  systemGroup: string;
  petNames: string[];
  includesSupplement: boolean;
};

/** The fields the combined-bag math needs from one saved pet. */
export type CombinedDog = {
  petName?: string;
  weight: string;
  activityLevel: string;
  size: string;
  systemGroup?: string;
  showSupplement?: boolean;
};

/**
 * The pure computation behind `useCombinedOffers`, so a caller that is not a
 * component — the contact manager's calculator tiles — can price a saved plan
 * without a hook.
 */
export function computeCombinedOffers(
  dogs: CombinedDog[],
  sheet: SheetData,
): CombinedOffer[] {
  if (dogs.length < 2) return [];

  // Group dogs by normalized food group so dogs on the same system group up.
  const groups = new Map<string, typeof dogs>();
  for (const d of dogs) {
    const g = normalizeSystemGroup(d.systemGroup);
    const arr = groups.get(g) ?? [];
    arr.push(d);
    groups.set(g, arr);
  }

  const offers: CombinedOffer[] = [];

  for (const [group, groupDogs] of groups) {
    if (groupDogs.length < 2) continue;

    const totalWeightLbs = groupDogs.reduce(
      (sum, d) => sum + (parseFloat(d.weight) || 0),
      0,
    );
    if (totalWeightLbs <= 0) continue;

    const sizes = sheet.getSizes(group);
    const supplements = sheet.getSupplementContainers(group);
    const systemPrice = sheet.getProductPrice(group);
    const premiumSystemPrice = systemPrice ? systemPrice.wholesalePrice : 0;

    // Find all available bag options (from smallest to largest)
    const availableBags = [...sizes]
      .filter((s) => (s.bagWeightLbs || 0) > 0)
      .sort((a, b) => (a.bagWeightLbs || 0) - (b.bagWeightLbs || 0));

    if (availableBags.length === 0) continue;

    // Per-dog current cost using each dog's own chosen bag size.
    const perDogDaily = groupDogs.reduce((sum, d) => {
      const dNorm = normalizeSystemGroup(d.systemGroup);
      const dSizes = sheet.getSizes(dNorm);
      const dSupps = sheet.getSupplementContainers(dNorm);
      const dPrice = sheet.getProductPrice(dNorm);
      const dSysPrice = dPrice ? dPrice.wholesalePrice : 0;
      const sizeRow2 = dSizes.find((s) => s.label === d.size);
      const kcalCup = sizeRow2?.kcalCup || 458;
      const bagWeight = sizeRow2?.bagWeightLbs || 8;
      const bagPrice = sizeRow2?.bagPrice || 26.25;
      const res = calculateDailyCost(
        d.weight,
        d.activityLevel,
        kcalCup,
        bagWeight,
        bagPrice,
        dSysPrice,
        d.size,
        dSupps,
        dNorm === "all_life_stage" ? 1 : undefined,
      );
      const includeSupp = d.showSupplement ?? true;
      return (
        sum + (res ? (includeSupp ? res.dailyCost : res.foodDailyCost) : 0)
      );
    }, 0);

    const recommendedLabel = recommendSize(totalWeightLbs);
    let bestForGroup: CombinedOffer | null = null;

    // Evaluate candidate bags: prefer recommended size, then larger bags that
    // provide savings.
    for (const sizeRow of availableBags) {
      const bagKcalCup = sizeRow.kcalCup || 458;
      const bagWeightLbs = sizeRow.bagWeightLbs || 8;
      let combinedDaily = 0;
      let combinedTotalDailyServings = 0;

      for (const d of groupDogs) {
        const res = calculateDailyCost(
          d.weight,
          d.activityLevel,
          bagKcalCup,
          bagWeightLbs,
          sizeRow.bagPrice || 26.25,
          premiumSystemPrice,
          sizeRow.label,
          supplements,
          group === "all_life_stage" ? 1 : undefined,
        );
        const includeSupp = d.showSupplement ?? true;
        combinedDaily += res
          ? includeSupp
            ? res.dailyCost
            : res.foodDailyCost
          : 0;
        if (res && bagKcalCup > 0) {
          combinedTotalDailyServings += res.dailyCalories / bagKcalCup;
        }
      }

      const totalServingsInBag = (bagWeightLbs || 0) * 4;
      const autoshipDays =
        combinedTotalDailyServings > 0
          ? Math.round(totalServingsInBag / combinedTotalDailyServings)
          : 0;

      const savingsDaily = perDogDaily - combinedDaily;
      const savingsMonthly = savingsDaily * 30;
      const perDogMonthly = perDogDaily * 30;
      const combinedMonthly = combinedDaily * 30;

      const isRecMatch = sizeRow.label === recommendedLabel;
      const isBetterSavings =
        !bestForGroup || savingsDaily > bestForGroup.savingsDaily;

      if (savingsDaily > 0.005) {
        if (isRecMatch || isBetterSavings) {
          bestForGroup = {
            sizeLabel: sizeRow.label,
            bagWeight: sizeRow.bagWeightLbs,
            totalWeightLbs,
            perDogDaily,
            perDogMonthly,
            combinedDaily,
            combinedMonthly,
            savingsDaily,
            savingsMonthly,
            autoshipDays,
            isCheaper: true,
            groupSize: groupDogs.length,
            systemGroup: group,
            petNames: groupDogs
              .map((d) => d.petName)
              .filter((n): n is string => Boolean(n && n.trim())),
            includesSupplement: groupDogs.some((d) => d.showSupplement ?? true),
          };
        }
      }
    }

    if (bestForGroup && bestForGroup.isCheaper) {
      offers.push(bestForGroup);
    }
  }

  return offers;
}

export function useCombinedOffers(
  dogs: CombinedDog[],
  sheet: SheetData,
): CombinedOffer[] {
  return useMemo(() => computeCombinedOffers(dogs, sheet), [dogs, sheet]);
}
