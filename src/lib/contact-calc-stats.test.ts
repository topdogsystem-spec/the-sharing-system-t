import { describe, expect, it } from "vitest";
import { contactCalcStats } from "./contact-calc-stats";
import type {
  CalculatorPlan,
  PlanCompare,
  PlanPet,
} from "./calculator-plan-schema";
import type { SheetData, SizeOption } from "@/hooks/useSheetData";

// The six systems' real bag rows are in the database; the tiles only need the
// shape, so the tests use one food's three bags.
const SIZES: SizeOption[] = [
  {
    label: "Small",
    price: 50,
    kcalCup: 458,
    bagWeightLbs: 8,
    bagPrice: 41.34,
    bagPriceRetail: 46,
  },
  {
    label: "Large",
    price: 90,
    kcalCup: 458,
    bagWeightLbs: 20,
    bagPrice: 80,
    bagPriceRetail: 92,
  },
  {
    label: "XL",
    price: 150,
    kcalCup: 458,
    bagWeightLbs: 40,
    bagPrice: 140,
    bagPriceRetail: 160,
  },
];

const sheet = (): SheetData => ({
  data: [],
  loading: false,
  error: null,
  getSizes: () => SIZES,
  getSupplementContainers: () => [],
  getProductPrice: () => ({ retailPrice: 60, wholesalePrice: 50 }),
});

const pet = (over: Partial<PlanPet> = {}): PlanPet => ({
  petName: "Rex",
  breed: "",
  age: "",
  sex: "Male",
  weight: "40",
  activityLevel: "typical",
  size: "Small",
  systemGroup: "all_life_stage",
  showSupplement: false,
  ...over,
});

const plan = (pets: PlanPet[], brand?: string): CalculatorPlan => ({
  pets,
  compare: brand
    ? { brand, owner: "", calories: "", price: "", bagWeight: "" }
    : undefined,
});

/** A plan whose "Compare to Your Brand" section holds real numbers. */
const comparePlan = (
  pets: PlanPet[],
  compare: Partial<PlanCompare>,
): CalculatorPlan => ({
  pets,
  compare: {
    brand: "",
    owner: "",
    calories: "",
    price: "",
    bagWeight: "",
    ...compare,
  },
});

describe("contactCalcStats", () => {
  it("reads empty when no pet has been saved", () => {
    const stats = contactCalcStats(null, sheet(), false);
    expect(stats.foods).toEqual([]);
    expect(stats.savedPets).toBe(0);
    expect(stats.dailyCost).toBe(0);
    expect(stats.monthlyCost).toBe(0);
    expect(stats.brand).toBeNull();
    expect(stats.brandDailyCost).toBeNull();
    expect(stats.brandMonthlyCost).toBeNull();
    expect(stats.printed).toBe(false);
  });

  it("names the food each saved pet is on, once per food", () => {
    const stats = contactCalcStats(
      plan([
        pet({ petName: "Rex" }),
        pet({ petName: "Bo", systemGroup: "lamb_rice" }),
        pet({ petName: "Duke" }),
      ]),
      sheet(),
      false,
    );
    expect(stats.foods).toEqual(["All Stage Food", "Lamb & Rice"]);
    expect(stats.savedPets).toBe(3);
  });

  it("prices a saved pet per day and per month", () => {
    const stats = contactCalcStats(plan([pet()]), sheet(), false);
    expect(stats.dailyCost).toBeGreaterThan(0);
    expect(stats.monthlyCost).toBeCloseTo(stats.dailyCost * 30, 6);
  });

  it("takes the combined-bag savings off two pets on the same food", () => {
    const one = contactCalcStats(plan([pet()]), sheet(), false);
    const two = contactCalcStats(
      plan([pet({ petName: "Rex" }), pet({ petName: "Bo" })]),
      sheet(),
      false,
    );
    expect(two.dailyCost).toBeGreaterThan(0);
    expect(two.dailyCost).toBeLessThan(one.dailyCost * 2);
  });

  it("shows the brand they compared against, and nothing when they did not", () => {
    expect(
      contactCalcStats(plan([pet()], "Purina Pro Plan"), sheet(), false).brand,
    ).toBe("Purina Pro Plan");
    expect(contactCalcStats(plan([pet()], "   "), sheet(), false).brand).toBe(
      null,
    );
  });

  it("reports whether the feeding plan was printed", () => {
    expect(contactCalcStats(plan([pet()]), sheet(), true).printed).toBe(true);
    expect(contactCalcStats(plan([pet()]), sheet(), false).printed).toBe(false);
  });

  it("prices the compared brand per day and per month", () => {
    const stats = contactCalcStats(
      comparePlan([pet()], {
        brand: "Purina Pro Plan",
        calories: "450",
        price: "60",
        bagWeight: "30",
      }),
      sheet(),
      false,
    );
    expect(stats.brand).toBe("Purina Pro Plan");
    // 40 lb typical dog: 967 kcal/day ÷ 450 kcal/cup × ($60 ÷ 120 cups).
    expect(stats.brandDailyCost).toBeCloseTo(1.07, 2);
    expect(stats.brandMonthlyCost).toBeCloseTo(32.23, 2);
  });

  it("shows no brand cost until the comparison numbers are filled in", () => {
    const stats = contactCalcStats(
      plan([pet()], "Purina Pro Plan"),
      sheet(),
      false,
    );
    expect(stats.brand).toBe("Purina Pro Plan");
    expect(stats.brandDailyCost).toBeNull();
    expect(stats.brandMonthlyCost).toBeNull();
  });

  it("adds up the brand cost for every saved pet", () => {
    const one = contactCalcStats(
      comparePlan([pet()], { calories: "450", price: "60", bagWeight: "30" }),
      sheet(),
      false,
    );
    const two = contactCalcStats(
      comparePlan([pet({ petName: "Rex" }), pet({ petName: "Bo" })], {
        calories: "450",
        price: "60",
        bagWeight: "30",
      }),
      sheet(),
      false,
    );
    expect(two.brandDailyCost).toBeCloseTo((one.brandDailyCost ?? 0) * 2, 6);
  });
});
