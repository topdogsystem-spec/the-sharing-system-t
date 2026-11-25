// Pure math logic for the Dog Food Advisor Calculator. Extracted so the
// component stays small and the calculations are independently testable.

export const CUPS_PER_LB = 4;
export const DAYS_PER_MONTH = 30;
export const KG_PER_LB = 0.453592;

export const ACTIVITY_MULTIPLIERS: Record<string, number> = {
  inactive: 0.8,
  typical: 1.0,
  active: 1.2,
  overweight: 0.8,
};

export const ACTIVITY_LABELS: Record<string, string> = {
  active: "Active (Puppy)",
  typical: "Typical (Adult)",
  inactive: "Inactive (Senior)",
  overweight: "Overweight",
};

export const ACTIVITY_DESCRIPTIONS: Record<string, string> = {
  active:
    "Puppies and highly active adult dogs — more calories for growth and energy.",
  typical: "Most adult dogs with normal daily activity.",
  inactive: "Senior or low-activity dogs — fewer calories needed.",
  overweight: "Dogs needing weight management — reduced calorie target.",
};

export type SizeOption = {
  label: string;
  price: number;
  retailPrice?: number;
  kcalCup: number;
  bagWeightLbs: number;
  bagPrice: number;
};

export type SupplementContainer = {
  count: number;
  unitPrice: number;
};

export type CalculatorResults = {
  dailyCalories: number;
  dailyServings: number;
  dailyCost: number;
  monthlyCost: number;
  premiumDailyCost: number;
  premiumMonthlyCost: number;
  activePrice: number;
  chewsPerDay: number;
  containerUsed: SupplementContainer | null;
  displaySuppDailyCost: number;
  displaySuppMonthlyCost: number;
  premiumFoodDailyCost: number;
  displayFoodDailyCost: number;
  savingsMonthly: number;
  daysBagWillLast: number;
};

export function recommendSize(weightLbs: number): string | null {
  if (weightLbs <= 0) return null;
  if (weightLbs >= 1 && weightLbs <= 15) return "Small";
  if (weightLbs >= 16 && weightLbs <= 44) return "Large";
  if (weightLbs >= 45) return "XL";
  return null;
}

export function fallbackBagWeight(size: string): number {
  if (size === "XL") return 40;
  if (size === "Large") return 20;
  return 8;
}

export function calcSupplementDailyCost(
  weightLbs: number,
  containers: SupplementContainer[],
  selectedSizeLabel: string,
): {
  dailyCost: number;
  chewsPerDay: number;
  containerUsed: SupplementContainer | null;
} {
  if (!containers || containers.length === 0) {
    return { dailyCost: 0, chewsPerDay: 0, containerUsed: null };
  }
  const chewsPerDay = weightLbs < 60 ? 1 : weightLbs < 100 ? 2 : 3;

  let containerUsed: SupplementContainer | null = null;
  let costPerChew = 0;

  if (selectedSizeLabel === "XL" && containers.length >= 2) {
    const c45 = containers.find((c) => c.count === 45) ?? containers[0];
    const c90 = containers.find((c) => c.count === 90) ?? containers[1];
    const combinedPrice = c45.unitPrice + c90.unitPrice;
    costPerChew = combinedPrice / 135;
    containerUsed = { count: 135, unitPrice: combinedPrice };
  } else if (selectedSizeLabel === "Small") {
    containerUsed = containers.find((c) => c.count === 45) ?? containers[0];
    costPerChew = containerUsed.unitPrice / containerUsed.count;
  } else {
    containerUsed =
      containers.find((c) => c.count === 90) ??
      containers[containers.length - 1];
    costPerChew = containerUsed.unitPrice / containerUsed.count;
  }

  return { dailyCost: costPerChew * chewsPerDay, chewsPerDay, containerUsed };
}

export type CalcInputs = {
  hasWeight: boolean;
  weightKg: number;
  weightLbs: number;
  activityLevel: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
  currentKcalCup: number;
  currentBagWeight: number;
  currentBagPrice: number;
  supplementContainers: SupplementContainer[];
  selectedSize: string;
  includeSupplement: "food_only" | "with_supplement" | "both";
  premiumSystemPrice: number;
};

export function computeResults(input: CalcInputs): CalculatorResults | null {
  const {
    hasWeight,
    weightKg,
    weightLbs,
    activityLevel,
    compareCalories,
    comparePrice,
    compareBagWeight,
    currentKcalCup,
    currentBagWeight,
    currentBagPrice,
    supplementContainers,
    selectedSize,
    includeSupplement,
    premiumSystemPrice,
  } = input;

  if (!hasWeight) return null;
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.0;
  const dailyCalories = 110 * Math.pow(weightKg, 0.75) * multiplier;

  const compKcal = parseFloat(compareCalories);
  const compPrice = parseFloat(comparePrice);
  const compLbs = parseFloat(compareBagWeight);
  const hasCompetitor =
    !isNaN(compKcal) &&
    compKcal > 0 &&
    !isNaN(compPrice) &&
    compPrice > 0 &&
    !isNaN(compLbs) &&
    compLbs > 0;

  const currentKcal = hasCompetitor ? compKcal : currentKcalCup;
  const dailyServings = dailyCalories / currentKcal;

  let dailyCost = 0;
  let monthlyCost = 0;
  if (hasCompetitor) {
    const totalServingsInBag = compLbs * CUPS_PER_LB;
    const costPerServing = compPrice / totalServingsInBag;
    dailyCost = dailyServings * costPerServing;
    monthlyCost = dailyCost * DAYS_PER_MONTH;
  }

  const premiumDailyServings = dailyCalories / currentKcalCup;
  const premiumTotalServings = currentBagWeight * CUPS_PER_LB;
  const premiumCostPerServing = currentBagPrice / premiumTotalServings;
  const premiumFoodDailyCost = premiumDailyServings * premiumCostPerServing;
  const daysBagWillLast = premiumTotalServings / premiumDailyServings;

  const supp = calcSupplementDailyCost(
    weightLbs,
    supplementContainers,
    selectedSize,
  );
  const suppDailyCost = supp.dailyCost;
  const suppMonthlyCost = suppDailyCost * DAYS_PER_MONTH;

  let activePrice = currentBagPrice;
  let premiumDailyCost = 0;
  let premiumMonthlyCost = 0;
  let displayFoodDailyCost = 0;
  let displaySuppDailyCost = 0;
  let displaySuppMonthlyCost = 0;
  let savingsMonthly = 0;

  if (includeSupplement === "food_only") {
    activePrice = currentBagPrice;
    premiumDailyCost = premiumFoodDailyCost;
    premiumMonthlyCost = premiumFoodDailyCost * DAYS_PER_MONTH;
    displayFoodDailyCost = premiumFoodDailyCost;
  } else if (includeSupplement === "with_supplement") {
    const containerPrice = supp.containerUsed?.unitPrice ?? 0;
    activePrice = containerPrice;
    premiumDailyCost = suppDailyCost;
    premiumMonthlyCost = suppMonthlyCost;
    displaySuppDailyCost = suppDailyCost;
    displaySuppMonthlyCost = suppMonthlyCost;
  } else {
    const totalDailyCost = premiumFoodDailyCost + suppDailyCost;
    activePrice = premiumSystemPrice || currentBagPrice;
    premiumDailyCost = totalDailyCost;
    premiumMonthlyCost = totalDailyCost * DAYS_PER_MONTH;
    displayFoodDailyCost = premiumFoodDailyCost;
    displaySuppDailyCost = suppDailyCost;
    displaySuppMonthlyCost = suppMonthlyCost;

    const containerPrice = supp.containerUsed?.unitPrice ?? 0;
    const individualTotalPrice = currentBagPrice + containerPrice;
    if (premiumSystemPrice > 0 && individualTotalPrice > premiumSystemPrice) {
      const ratio = premiumSystemPrice / individualTotalPrice;
      savingsMonthly =
        (totalDailyCost - totalDailyCost * ratio) * DAYS_PER_MONTH;
    }
  }

  return {
    dailyCalories,
    dailyServings,
    dailyCost,
    monthlyCost,
    premiumDailyCost,
    premiumMonthlyCost,
    activePrice,
    chewsPerDay: supp.chewsPerDay,
    containerUsed: supp.containerUsed,
    displaySuppDailyCost,
    displaySuppMonthlyCost,
    premiumFoodDailyCost,
    displayFoodDailyCost,
    savingsMonthly,
    daysBagWillLast,
  };
}
