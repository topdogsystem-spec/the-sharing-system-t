// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

// The flow calls server functions and the shared feeding list. Neither may
// reach the network in a test; `useServerFn` is identity so the mocks run.
vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/calculator-plans.functions", () => ({
  saveCalculatorPlan: vi.fn(),
  restoreCalculatorPlan: vi.fn(),
}));
vi.mock("@/hooks/useFeedingList", () => ({
  useFeedingList: () => ({ dogs: [], addDog: vi.fn(), replaceAll: vi.fn() }),
}));

import type { CalculatorPlan } from "@/lib/calculator-plan-schema";
import { CompareScopeProvider, useCompareSession } from "./useCompareSession";
import { useCalculatorPlanFlow } from "./useCalculatorPlanFlow";

const DEBOUNCE_MS = 1200;

const wrapperFor = (storageKey: string) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <CompareScopeProvider storageKey={storageKey}>
        {children}
      </CompareScopeProvider>
    );
  };

function useHarness(persist: (plan: CalculatorPlan) => Promise<boolean>) {
  const compare = useCompareSession();
  useCalculatorPlanFlow({
    compareBrand: compare.compareBrand,
    compareOwner: compare.compareOwner,
    compareCalories: compare.compareCalories,
    comparePrice: compare.comparePrice,
    compareBagWeight: compare.compareBagWeight,
    persist,
  });
  return compare;
}

const wait = (ms: number) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(cleanup);

describe("a contact's calculator comparison", () => {
  it("writes nothing just because the contact was opened", async () => {
    const persist = vi.fn(async (_plan: CalculatorPlan) => true);
    renderHook(() => useHarness(persist), {
      wrapper: wrapperFor("contact-compare-open"),
    });

    await wait(DEBOUNCE_MS + 200);

    expect(persist).not.toHaveBeenCalled();
  });

  it("saves the current brand to the contact it was typed for", async () => {
    const persist = vi.fn(async (_plan: CalculatorPlan) => true);
    const { result } = renderHook(() => useHarness(persist), {
      wrapper: wrapperFor("contact-compare-save"),
    });

    act(() => {
      result.current.setCompareBrand("Purina Pro Plan");
      result.current.setComparePrice("54.99");
    });

    await wait(DEBOUNCE_MS + 200);

    expect(persist).toHaveBeenCalledTimes(1);
    const saved = persist.mock.calls[0][0];
    expect(saved.compare?.brand).toBe("Purina Pro Plan");
    expect(saved.compare?.price).toBe("54.99");
    // No pet on file yet — the brand alone is still worth keeping.
    expect(saved.pets).toEqual([]);
  });

  it("saves again when the brand is changed", async () => {
    const persist = vi.fn(async (_plan: CalculatorPlan) => true);
    const { result } = renderHook(() => useHarness(persist), {
      wrapper: wrapperFor("contact-compare-change"),
    });

    act(() => {
      result.current.setCompareBrand("Purina Pro Plan");
    });
    await wait(DEBOUNCE_MS + 200);

    act(() => {
      result.current.setCompareBrand("Hill's Science Diet");
    });
    await wait(DEBOUNCE_MS + 200);

    expect(persist).toHaveBeenCalledTimes(2);
    const second = persist.mock.calls[1][0];
    expect(second.compare?.brand).toBe("Hill's Science Diet");
  });
  it("keeps one contact's brand out of another contact's calculator", async () => {
    const persistA = vi.fn(async (_plan: CalculatorPlan) => true);
    const first = renderHook(() => useHarness(persistA), {
      wrapper: wrapperFor("contact-a"),
    });
    act(() => {
      first.result.current.setCompareBrand("Purina Pro Plan");
    });
    await wait(DEBOUNCE_MS + 200);
    expect(persistA).toHaveBeenCalledTimes(1);
    first.unmount();

    const persistB = vi.fn(async (_plan: CalculatorPlan) => true);
    const second = renderHook(() => useHarness(persistB), {
      wrapper: wrapperFor("contact-b"),
    });
    expect(second.result.current.compareBrand).toBe("");
    await wait(DEBOUNCE_MS + 200);
    // Nothing typed for contact B, so nothing is written for contact B.
    expect(persistB).not.toHaveBeenCalled();
  });

  it("still has the brand after the page is reloaded for the same contact", async () => {
    const persist = vi.fn(async (_plan: CalculatorPlan) => true);
    const first = renderHook(() => useHarness(persist), {
      wrapper: wrapperFor("contact-reload"),
    });
    act(() => {
      first.result.current.setCompareBrand("Hill's Science Diet");
      first.result.current.setComparePrice("62.00");
    });
    await wait(DEBOUNCE_MS + 200);
    first.unmount();

    const reopened = renderHook(() => useHarness(persist), {
      wrapper: wrapperFor("contact-reload"),
    });
    expect(reopened.result.current.compareBrand).toBe("Hill's Science Diet");
    expect(reopened.result.current.comparePrice).toBe("62.00");
  });
});
