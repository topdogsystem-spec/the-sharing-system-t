// Competitor ("your current brand") cost comparisons for the calculator.
// Two figures are produced from the same inputs:
//  - competitor: uses the cost the member actually sees (honours the
//    food-only / food + supplement choice).
//  - competitorForCompare: always uses food + supplement, because the compare
//    section shows both of our daily figures side by side.

import { useMemo } from "react";
import { calculateCompetitorCost } from "@/lib/calculator-math";

type CompetitorResult = ReturnType<typeof calculateCompetitorCost>;

const EMPTY: CompetitorResult = {
  dailyCost: null,
  monthlyCost: null,
  savingsDaily: null,
  savingsMonthly: null,
};

function computeCompetitor(
  hasWeight: boolean,
  weight: string,
  activityLevel: string,
  calories: string,
  price: string,
  bagWeight: string,
  ourDailyCost: number,
): CompetitorResult {
  if (!hasWeight) return EMPTY;
  return calculateCompetitorCost(
    weight,
    activityLevel,
    parseFloat(calories) || 0,
    parseFloat(price) || 0,
    parseFloat(bagWeight) || 0,
    ourDailyCost,
  );
}

export type UseCalculatorCompetitorArgs = {
  hasWeight: boolean;
  weight: string;
  activityLevel: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
  /** Cost shown to the member (honours the food / supplement choice). */
  displayDailyCost: number;
  /** Food + supplement total, used by the compare section. */
  manualTotalDaily: number;
};

export function useCalculatorCompetitor({
  hasWeight,
  weight,
  activityLevel,
  compareCalories,
  comparePrice,
  compareBagWeight,
  displayDailyCost,
  manualTotalDaily,
}: UseCalculatorCompetitorArgs) {
  const competitor = useMemo(
    () =>
      computeCompetitor(
        hasWeight,
        weight,
        activityLevel,
        compareCalories,
        comparePrice,
        compareBagWeight,
        displayDailyCost,
      ),
    [
      hasWeight,
      weight,
      activityLevel,
      compareCalories,
      comparePrice,
      compareBagWeight,
      displayDailyCost,
    ],
  );

  const competitorForCompare = useMemo(
    () =>
      computeCompetitor(
        hasWeight,
        weight,
        activityLevel,
        compareCalories,
        comparePrice,
        compareBagWeight,
        manualTotalDaily,
      ),
    [
      hasWeight,
      weight,
      activityLevel,
      compareCalories,
      comparePrice,
      compareBagWeight,
      manualTotalDaily,
    ],
  );

  return { competitor, competitorForCompare };
}
