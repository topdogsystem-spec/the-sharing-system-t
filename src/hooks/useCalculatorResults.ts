// Derived calculator figures for the currently entered pet: the daily cost
// results, the cost shown to the member (honouring the food / supplement
// choice), cups per day, autoship days, and the purchase prices.

import { useMemo } from "react";
import {
  calculateDailyCost,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";

export type UseCalculatorResultsArgs = {
  weight: string;
  activityLevel: string;
  selectedSize: string;
  availableSizes: SizeOption[];
  supplementContainers: SupplementContainer[];
  premiumKcalCup: number;
  premiumBagWeightLbs: number;
  premiumBagPrice: number;
  premiumSystemPrice: number;
  productId?: number;
  showFood: boolean;
  showSupplement: boolean;
};

export function useCalculatorResults({
  weight,
  activityLevel,
  selectedSize,
  availableSizes,
  supplementContainers,
  premiumKcalCup,
  premiumBagWeightLbs,
  premiumBagPrice,
  premiumSystemPrice,
  productId,
  showFood,
  showSupplement,
}: UseCalculatorResultsArgs) {
  const currentSize = availableSizes.find((s) => s.label === selectedSize);
  const currentKcalCup = currentSize?.kcalCup || premiumKcalCup;
  const currentBagWeight = currentSize?.bagWeightLbs || premiumBagWeightLbs;
  const currentBagPrice = currentSize?.bagPrice || premiumBagPrice;
  const currentRetail = currentSize?.retailPrice ?? 0;

  const results = useMemo(
    () =>
      calculateDailyCost(
        weight,
        activityLevel,
        currentKcalCup,
        currentBagWeight,
        currentBagPrice,
        premiumSystemPrice,
        selectedSize,
        supplementContainers,
        productId,
      ),
    [
      weight,
      activityLevel,
      currentKcalCup,
      currentBagWeight,
      currentBagPrice,
      premiumSystemPrice,
      selectedSize,
      supplementContainers,
      productId,
    ],
  );

  // Display cost reflects the member's food/supplement selection.
  // Both on  → food + supplement (default).
  // Food only → food cost.
  // Supp only → supplement cost.
  // Both off  → 0.
  const displayDailyCost = (() => {
    if (!results) return 0;
    if (showFood && showSupplement) return results.dailyCost;
    if (showFood) return results.foodDailyCost;
    if (showSupplement) return results.suppDailyCost;
    return 0;
  })();

  const dailyCups =
    results && currentKcalCup > 0 ? results.dailyCalories / currentKcalCup : 0;
  const autoshipDays = results ? Math.round(results.daysBagWillLast) : 0;

  const includesCount = selectedSize.toLowerCase().includes("small")
    ? 45
    : selectedSize.toLowerCase().includes("xl")
      ? 135
      : 90;

  // Purchase price reflects the food/supplement selection.
  // With supplement  → system price (food + supplement bundle).
  // Without supplement → food-only bag prices.
  const displayRetail = showSupplement
    ? currentRetail
    : (currentSize?.bagPriceRetail ?? 0);
  const displayWholesale = showSupplement
    ? (currentSize?.price ?? 0)
    : (currentSize?.bagPrice ?? 0);

  return {
    results,
    displayDailyCost,
    dailyCups,
    autoshipDays,
    includesCount,
    currentBagWeight,
    displayRetail,
    displayWholesale,
  };
}
