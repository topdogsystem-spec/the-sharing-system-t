// Pure math logic for the enhanced inline Dog Food Advisor Calculator.
// Food + supplement are always combined (no food-only/supplement/both radio).
// Competitor comparison uses CUPS_PER_LB (*4) — same basis as premium.

export const CUPS_PER_LB = 4;
export const DAYS_PER_MONTH = 30;
export const KG_PER_LB = 2.20462;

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
  bagPriceRetail?: number;
};

export type SupplementContainer = {
  count: number;
  unitPrice: number;
  retailUnitPrice: number;
};

export type CalculatorResults = {
  dailyCalories: number;
  dailyCost: number;
  monthlyCost: number;
  daysBagWillLast: number;
  foodDailyCost: number;
  foodMonthlyCost: number;
  suppDailyCost: number;
  suppMonthlyCost: number;
  totalDailyCost: number;
  totalMonthlyCost: number;
  chewsPerDay: number;
  containerUsed: SupplementContainer | null;
};

export function recommendSize(weightLbs: number): string | null {
  if (weightLbs <= 0) return null;
  if (weightLbs >= 1 && weightLbs <= 15) return "Small";
  if (weightLbs >= 16 && weightLbs <= 44) return "Large";
  if (weightLbs >= 45) return "XL";
  return null;
}

/**
 * Supplement dosage. Enhanced inline version: 45 for Small, 90 for everything
 * else (Large AND XL). Does NOT combine 45+90 for XL.
 */
export function calcSupplementDailyCost(
  weightLbs: number,
  containers: SupplementContainer[],
  selectedSizeLabel: string,
): {
  dailyCost: number;
  monthlyCost: number;
  chewsPerDay: number;
  containerUsed: SupplementContainer | null;
} {
  if (!containers || containers.length === 0) {
    return {
      dailyCost: 0,
      monthlyCost: 0,
      chewsPerDay: 0,
      containerUsed: null,
    };
  }
  const chewsPerDay = weightLbs < 60 ? 1 : weightLbs < 100 ? 2 : 3;
  const targetCount = selectedSizeLabel.toLowerCase().includes("small")
    ? 45
    : 90;
  const container =
    containers.find((c) => c.count === targetCount) ??
    containers.reduce((prev, curr) =>
      Math.abs(curr.count - targetCount) < Math.abs(prev.count - targetCount)
        ? curr
        : prev,
    );
  if (!container || container.count === 0) {
    return { dailyCost: 0, monthlyCost: 0, chewsPerDay, containerUsed: null };
  }
  const costPerChew = container.unitPrice / container.count;
  const dailyCost = costPerChew * chewsPerDay;
  return {
    dailyCost,
    monthlyCost: dailyCost * DAYS_PER_MONTH,
    chewsPerDay,
    containerUsed: container,
  };
}

/**
 * Main cost: food + supplement always combined.
 * Waltham MER: 110 * kg^0.75 * multiplier.
 * Fallback bag weights by size: productId===1 (All Life Stage) uses 8/20/40,
 * others use 6.6/17.6/35.3.
 */
export function calculateDailyCost(
  weight: string,
  activityLevel: string,
  premiumKcalCup: number,
  premiumBagWeightLbs: number,
  premiumBagPrice: number,
  premiumSystemPrice: number,
  selectedSizeLabel: string,
  supplementContainers: SupplementContainer[],
  productId?: number,
): CalculatorResults | null {
  const w = parseFloat(weight);
  if (isNaN(w) || w <= 0 || !activityLevel) return null;

  const weightLbs = w;
  const weightKg = w / KG_PER_LB;
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] || 1.0;
  const dailyCalories = 110 * Math.pow(weightKg, 0.75) * multiplier;

  let premiumFoodDailyCost = 0;
  let daysBagWillLast = 0;

  if (premiumBagWeightLbs > 0 && premiumKcalCup > 0 && premiumBagPrice > 0) {
    const premiumDailyServings = dailyCalories / premiumKcalCup;
    const premiumTotalServingsInBag = premiumBagWeightLbs * CUPS_PER_LB;
    const premiumCostPerServing = premiumBagPrice / premiumTotalServingsInBag;
    premiumFoodDailyCost = premiumDailyServings * premiumCostPerServing;
    daysBagWillLast = premiumTotalServingsInBag / premiumDailyServings;
  } else {
    const lbl = (selectedSizeLabel || "").toLowerCase();
    let fallbackBagWeight = productId === 1 ? 8 : 6.6;
    if (lbl.includes("xl")) fallbackBagWeight = productId === 1 ? 40 : 35.3;
    else if (lbl.includes("large"))
      fallbackBagWeight = productId === 1 ? 20 : 17.6;
    const fallbackBagPrice =
      premiumSystemPrice > 0 ? premiumSystemPrice * 0.65 : 26.25;
    const fallbackServings = fallbackBagWeight * CUPS_PER_LB;
    const kcal = premiumKcalCup > 0 ? premiumKcalCup : 458;
    const premiumDailyServings = dailyCalories / kcal;
    premiumFoodDailyCost =
      premiumDailyServings * (fallbackBagPrice / fallbackServings);
    daysBagWillLast = (fallbackBagWeight * CUPS_PER_LB) / premiumDailyServings;
  }

  const supp = calcSupplementDailyCost(
    weightLbs,
    supplementContainers,
    selectedSizeLabel,
  );
  const suppDailyCost = supp.dailyCost;
  const foodMonthlyCost = premiumFoodDailyCost * DAYS_PER_MONTH;
  const suppMonthlyCost = supp.monthlyCost;
  const totalDailyCost = premiumFoodDailyCost + suppDailyCost;

  return {
    dailyCalories,
    dailyCost: totalDailyCost,
    monthlyCost: totalDailyCost * DAYS_PER_MONTH,
    daysBagWillLast,
    foodDailyCost: premiumFoodDailyCost,
    foodMonthlyCost,
    suppDailyCost,
    suppMonthlyCost,
    totalDailyCost,
    totalMonthlyCost: totalDailyCost * DAYS_PER_MONTH,
    chewsPerDay: supp.chewsPerDay,
    containerUsed: supp.containerUsed,
  };
}

export type CompetitorResult = {
  dailyCost: number | null;
  monthlyCost: number | null;
  savingsDaily: number | null;
  savingsMonthly: number | null;
};

/**
 * Competitor comparison. Uses CUPS_PER_LB (*4) for total servings — same
 * basis as the premium side — so the comparison is apples-to-apples.
 */
export function calculateCompetitorCost(
  weight: string,
  activityLevel: string,
  competitorKcal: number,
  competitorPrice: number,
  competitorLbs: number,
  ourDailyCost: number,
): CompetitorResult {
  const w = parseFloat(weight);
  if (isNaN(w) || w <= 0 || !activityLevel) {
    return {
      dailyCost: null,
      monthlyCost: null,
      savingsDaily: null,
      savingsMonthly: null,
    };
  }
  const weightKg = w / KG_PER_LB;
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] || 1.0;
  const dailyCalories = 110 * Math.pow(weightKg, 0.75) * multiplier;

  let dailyCost: number | null = null;
  let monthlyCost: number | null = null;
  if (competitorKcal > 0 && competitorPrice > 0 && competitorLbs > 0) {
    const dailyServings = dailyCalories / competitorKcal;
    const totalServingsInBag = competitorLbs * CUPS_PER_LB;
    const costPerServing = competitorPrice / totalServingsInBag;
    dailyCost = dailyServings * costPerServing;
    monthlyCost = dailyCost * DAYS_PER_MONTH;
  }

  const ourMonthlyCost = ourDailyCost * DAYS_PER_MONTH;
  const savingsDaily = dailyCost !== null ? dailyCost - ourDailyCost : null;
  const savingsMonthly =
    monthlyCost !== null ? monthlyCost - ourMonthlyCost : null;

  return { dailyCost, monthlyCost, savingsDaily, savingsMonthly };
}
