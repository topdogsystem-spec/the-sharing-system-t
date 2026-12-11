// Brand-comparison selection for the calculator's "Compare the Cost of Your
// Current Brand" section.
//
// The comparison can cover any number of the member's saved pets: each
// selected pet contributes its own weight/activity to the competitor math and
// its own food (or food + supplement) cost on the system currently shown in
// the calculator. When the member has no saved pets, the comparison falls back
// to the single manual entry (activity level + weight) from the calculator.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  calculateDailyCost,
  calculateCompetitorCost,
  recommendSize,
  DAYS_PER_MONTH,
  type CalculatorResults,
  type CompetitorResult,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";
import type { FeedingDogWithCost } from "@/hooks/useFeedingList";

export type UseCalculatorCompareArgs = {
  savedPets: FeedingDogWithCost[];
  availableSizes: SizeOption[];
  supplementContainers: SupplementContainer[];
  premiumKcalCup: number;
  premiumBagWeightLbs: number;
  premiumBagPrice: number;
  premiumSystemPrice: number;
  productId?: number;
  selectedSize: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
  /** Results for the manual entry (null until weight + activity are set). */
  manualResults: CalculatorResults | null;
  /** Daily cost currently displayed for the manual entry. */
  manualDailyCost: number;
  /** Competitor result computed for the manual entry. */
  manualCompetitor: CompetitorResult;
  /** True when the manual entry has both a weight and an activity level. */
  hasManualEntry: boolean;
};

export type CalculatorCompareState = {
  selectedPetIds: string[];
  togglePet: (id: string) => void;
  petOptions: { id: string; name: string }[];
  petCount: number;
  ourFoodDailyCost: number;
  ourDailyCost: number;
  competitor: CompetitorResult;
  needsManualEntry: boolean;
  noPetSelected: boolean;
};

export function useCalculatorCompare({
  savedPets,
  availableSizes,
  supplementContainers,
  premiumKcalCup,
  premiumBagWeightLbs,
  premiumBagPrice,
  premiumSystemPrice,
  productId,
  selectedSize,
  compareCalories,
  comparePrice,
  compareBagWeight,
  manualResults,
  manualDailyCost,
  manualCompetitor,
  hasManualEntry,
}: UseCalculatorCompareArgs): CalculatorCompareState {
  const [selectedPetIds, setSelectedPetIds] = useState<string[]>([]);
  // Mirrors the saved list so a newly saved pet starts selected while a pet
  // the member unchecked stays unchecked.
  const knownIds = useRef<string[]>([]);

  useEffect(() => {
    const ids = savedPets.map((d) => d.id);
    const added = ids.filter((id) => !knownIds.current.includes(id));
    knownIds.current = ids;
    setSelectedPetIds((prev) => {
      const kept = prev.filter((id) => ids.includes(id));
      if (added.length === 0) return kept.length === prev.length ? prev : kept;
      return [...kept, ...added];
    });
  }, [savedPets]);

  const selectedPets = useMemo(
    () => savedPets.filter((d) => selectedPetIds.includes(d.id)),
    [savedPets, selectedPetIds],
  );

  const totals = useMemo(() => {
    if (savedPets.length === 0) {
      return {
        petCount: 0,
        ourFood: manualResults ? manualResults.foodDailyCost : 0,
        ourTotal: manualDailyCost,
        competitor: manualCompetitor,
      };
    }

    const kcal = parseFloat(compareCalories) || 0;
    const price = parseFloat(comparePrice) || 0;
    const lbs = parseFloat(compareBagWeight) || 0;

    let ourFood = 0;
    let ourTotal = 0;
    let compDaily = 0;
    let compMonthly = 0;
    let anyComp = false;

    for (const dog of selectedPets) {
      const dogWeightNum = parseFloat(dog.weight);
      const rec = isNaN(dogWeightNum) ? null : recommendSize(dogWeightNum);
      // Use the pet's own saved size when this system offers it, otherwise the
      // size recommended for its weight, otherwise the current selection.
      const dogSize =
        availableSizes.find((s) => s.label === dog.size)?.label ??
        (rec && availableSizes.some((s) => s.label === rec)
          ? rec
          : selectedSize);
      const sizeRow = availableSizes.find((s) => s.label === dogSize);
      const dogResults = calculateDailyCost(
        dog.weight,
        dog.activityLevel,
        sizeRow?.kcalCup || premiumKcalCup,
        sizeRow?.bagWeightLbs || premiumBagWeightLbs,
        sizeRow?.bagPrice || premiumBagPrice,
        premiumSystemPrice,
        dogSize,
        supplementContainers,
        productId,
      );
      if (!dogResults) continue;
      const dogTotal = dog.showSupplement
        ? dogResults.dailyCost
        : dogResults.foodDailyCost;
      ourFood += dogResults.foodDailyCost;
      ourTotal += dogTotal;
      const dogCompetitor = calculateCompetitorCost(
        dog.weight,
        dog.activityLevel,
        kcal,
        price,
        lbs,
        dogTotal,
      );
      if (dogCompetitor.dailyCost !== null) {
        compDaily += dogCompetitor.dailyCost;
        compMonthly += dogCompetitor.monthlyCost ?? 0;
        anyComp = true;
      }
    }

    return {
      petCount: selectedPets.length,
      ourFood,
      ourTotal,
      competitor: {
        dailyCost: anyComp ? compDaily : null,
        monthlyCost: anyComp ? compMonthly : null,
        savingsDaily: anyComp ? compDaily - ourTotal : null,
        savingsMonthly: anyComp
          ? compMonthly - ourTotal * DAYS_PER_MONTH
          : null,
      } as CompetitorResult,
    };
  }, [
    savedPets,
    selectedPets,
    availableSizes,
    supplementContainers,
    premiumKcalCup,
    premiumBagWeightLbs,
    premiumBagPrice,
    premiumSystemPrice,
    productId,
    selectedSize,
    compareCalories,
    comparePrice,
    compareBagWeight,
    manualResults,
    manualDailyCost,
    manualCompetitor,
  ]);

  const petOptions = useMemo(
    () =>
      savedPets.map((d) => ({
        id: d.id,
        name: d.petName?.trim() || "Unnamed pet",
      })),
    [savedPets],
  );

  return {
    selectedPetIds,
    togglePet: (id: string) =>
      setSelectedPetIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
      ),
    petOptions,
    petCount: totals.petCount,
    ourFoodDailyCost: totals.ourFood,
    ourDailyCost: totals.ourTotal,
    competitor: totals.competitor,
    needsManualEntry: savedPets.length === 0 && !hasManualEntry,
    noPetSelected: savedPets.length > 0 && selectedPets.length === 0,
  };
}
