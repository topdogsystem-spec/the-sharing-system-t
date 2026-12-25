// Opens the calculator with a plan already on file.
//
// A calculator shared to a saved contact carries that contact's plan: the pet
// the member entered for the prospect, or the pet the prospect saved in an
// earlier visit. Applying it once on arrival means the page is priced straight
// away instead of asking the visitor to retype what is already known.

import { useEffect, useRef } from "react";
import { useFeedingList } from "./useFeedingList";
import { useCompareSession } from "./useCompareSession";
import {
  compareHasContent,
  type CalculatorPlan,
} from "@/lib/calculator-plan-schema";

export function useInitialCalculatorPlan(
  plan: CalculatorPlan | null | undefined,
): void {
  const { replaceAll } = useFeedingList();
  const {
    setCompareBrand,
    setCompareOwner,
    setCompareCalories,
    setComparePrice,
    setCompareBagWeight,
  } = useCompareSession();

  // The plan is applied once per distinct payload, so a re-render (or a fresh
  // object with the same contents) never wipes what the visitor has typed.
  const applied = useRef<string | null>(null);

  useEffect(() => {
    if (!plan || plan.pets.length === 0) return;
    const key = JSON.stringify(plan);
    if (applied.current === key) return;
    applied.current = key;

    replaceAll(plan.pets.map((pet) => ({ ...pet, id: crypto.randomUUID() })));
    // A plan saved before any brand was entered carries an all-blank
    // comparison; applying it would wipe the values the member is working on
    // (a refresh would look like it lost their work).
    if (compareHasContent(plan.compare) && plan.compare) {
      setCompareBrand(plan.compare.brand);
      setCompareOwner(plan.compare.owner);
      setCompareCalories(plan.compare.calories);
      setComparePrice(plan.compare.price);
      setCompareBagWeight(plan.compare.bagWeight);
    }
    const group = plan.pets[0]?.systemGroup;
    if (group && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("calculator-set-system", { detail: group }),
      );
    }
  }, [
    plan,
    replaceAll,
    setCompareBrand,
    setCompareOwner,
    setCompareCalories,
    setComparePrice,
    setCompareBagWeight,
  ]);
}
