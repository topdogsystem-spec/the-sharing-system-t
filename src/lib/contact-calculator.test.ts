import { describe, expect, it } from "vitest";
import { samePlanContent } from "./contact-calculator";
import type { CalculatorPlan } from "./calculator-plan-schema";

const pet = (over: Partial<CalculatorPlan["pets"][number]> = {}) => ({
  petName: "Rex",
  breed: "",
  age: "",
  sex: "Male" as const,
  weight: "40",
  activityLevel: "typical",
  size: "Medium",
  systemGroup: "all_life_stage",
  showSupplement: true,
  ...over,
});

const plan = (over: Partial<CalculatorPlan> = {}): CalculatorPlan => ({
  pets: [pet()],
  compare: {
    brand: "Purina Pro Plan",
    owner: "",
    calories: "380",
    price: "54.99",
    bagWeight: "34",
  },
  ...over,
});

describe("samePlanContent", () => {
  it("treats a plan with the same pets and comparison as unchanged", () => {
    expect(samePlanContent(plan(), plan())).toBe(true);
  });

  it("sees a changed current brand", () => {
    const changed = plan({
      compare: {
        brand: "Hill's Science Diet",
        owner: "",
        calories: "380",
        price: "54.99",
        bagWeight: "34",
      },
    });
    expect(samePlanContent(plan(), changed)).toBe(false);
  });

  it("sees a changed pet", () => {
    expect(
      samePlanContent(plan(), plan({ pets: [pet({ weight: "55" })] })),
    ).toBe(false);
  });

  it("sees an added pet", () => {
    expect(
      samePlanContent(plan(), plan({ pets: [pet(), pet({ petName: "Ada" })] })),
    ).toBe(false);
  });

  it("treats a missing comparison and an all-blank one alike", () => {
    const blank = plan({
      compare: { brand: "", owner: "", calories: "", price: "", bagWeight: "" },
    });
    expect(samePlanContent(plan({ compare: undefined }), blank)).toBe(true);
  });
});
