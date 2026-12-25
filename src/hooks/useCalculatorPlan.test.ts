// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  restoreCalculatorPlan: vi.fn(),
  replaceAll: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/calculator-plans.functions", () => ({
  restoreCalculatorPlan: mocks.restoreCalculatorPlan,
  saveCalculatorPlan: vi.fn(),
}));
vi.mock("@/hooks/useFeedingList", () => ({
  useFeedingList: () => ({ dogs: [], replaceAll: mocks.replaceAll }),
}));
vi.mock("@/hooks/useCompareSession", () => ({
  useCompareSession: () => ({
    compareBrand: "",
    compareOwner: "",
    compareCalories: "",
    comparePrice: "",
    compareBagWeight: "",
    setCompareBrand: vi.fn(),
    setCompareOwner: vi.fn(),
    setCompareCalories: vi.fn(),
    setComparePrice: vi.fn(),
    setCompareBagWeight: vi.fn(),
  }),
}));

import { useCalculatorPlan } from "./useCalculatorPlan";
import { PLAN_CODE_KEY } from "./usePlanCode";

const restoredPlan = {
  pets: [
    {
      petName: "Rex",
      breed: "",
      age: "",
      sex: "Male" as const,
      weight: "40",
      activityLevel: "typical",
      size: "Medium",
      systemGroup: "all_life_stage",
      showSupplement: true,
    },
  ],
  compare: { brand: "", owner: "", calories: "", price: "", bagWeight: "" },
};

describe("restore code scope", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mocks.restoreCalculatorPlan.mockReset();
    mocks.restoreCalculatorPlan.mockResolvedValue(restoredPlan);
    mocks.replaceAll.mockReset();
  });

  it("adopts the code in the member's own calculator", async () => {
    const { result } = renderHook(() => useCalculatorPlan());
    await act(async () => {
      await result.current.restore("ABCD-EFGH");
    });
    expect(window.localStorage.getItem(PLAN_CODE_KEY)).toBe("ABCDEFGH");
  });

  it("never adopts the member's code inside a contact's calculator", async () => {
    const { result } = renderHook(() =>
      useCalculatorPlan({ contactScoped: true }),
    );
    await act(async () => {
      await result.current.restore("ABCD-EFGH");
    });
    expect(window.localStorage.getItem(PLAN_CODE_KEY)).toBeNull();
    expect(mocks.replaceAll).toHaveBeenCalledTimes(1);
  });
});
