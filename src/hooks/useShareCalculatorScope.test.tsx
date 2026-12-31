// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

import {
  FeedingListScopeProvider,
  useFeedingList,
  type FeedingDog,
} from "./useFeedingList";
import { PlanCodeScopeProvider, usePlanCode } from "./usePlanCode";

// A member's own browser holds their own saved pets and their own restore code.
// A calculator shared to a prospect must open on neither of them: it shows the
// contact's plan (or a blank form), and the prospect's own saves stay with the
// link instead of landing in the member's list.

const MEMBER_PETS: FeedingDog[] = [
  {
    id: "1",
    petName: "Bella",
    breed: "Labrador",
    age: "3",
    sex: "Female",
    weight: "20",
    activityLevel: "typical",
    size: "Medium",
    systemGroup: "all_life_stage",
    showSupplement: true,
  },
  {
    id: "2",
    petName: "Tootsy",
    breed: "Pug",
    age: "6",
    sex: "Female",
    weight: "22",
    activityLevel: "typical",
    size: "Large",
    systemGroup: "all_life_stage",
    showSupplement: true,
  },
];

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("feedingDogs", JSON.stringify(MEMBER_PETS));
  window.localStorage.setItem("tsc:calculator-plan-code", "2G95BUAJ");
});

afterEach(cleanup);

describe("a shared calculator's own stores", () => {
  it("does not open on the viewer's own saved pets", () => {
    const { result } = renderHook(() => useFeedingList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <FeedingListScopeProvider storageKey="share-calc-token123">
          {children}
        </FeedingListScopeProvider>
      ),
    });

    expect(result.current.dogs).toHaveLength(0);
  });

  it("does not open on the viewer's own restore code", () => {
    const { result } = renderHook(() => usePlanCode(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <PlanCodeScopeProvider storageKey="share-plan-token123">
          {children}
        </PlanCodeScopeProvider>
      ),
    });

    expect(result.current.code).toBeNull();
  });

  it("still reads the member's own pets and code outside a share link", () => {
    const pets = renderHook(() => useFeedingList());
    const plan = renderHook(() => usePlanCode());

    expect(pets.result.current.dogs.map((d) => d.petName)).toEqual([
      "Bella",
      "Tootsy",
    ]);
    expect(plan.result.current.code).toBe("2G95BUAJ");
  });
});
