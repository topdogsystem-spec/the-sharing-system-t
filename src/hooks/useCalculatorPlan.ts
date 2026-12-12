// Save / restore the whole calculator as a short "restore code".
//
// Pet owners who are not members can save everything they entered — every
// saved pet plus the current-brand comparison details — and get back an
// 8-character code. Typing that code later (on any device) rebuilds the plan:
// the saved pets are replaced, the comparison fields are refilled, and the
// carousel jumps to the food the first pet is on.

import { useCallback, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useFeedingList } from "@/hooks/useFeedingList";
import { useCompareSession } from "@/hooks/useCompareSession";
import { usePlanCode } from "@/hooks/usePlanCode";
import {
  restoreCalculatorPlan,
  saveCalculatorPlan,
} from "@/lib/calculator-plans.functions";
import {
  normalizePlanCode,
  type CalculatorPlan,
  type PlanPet,
} from "@/lib/calculator-plan-schema";

export function useCalculatorPlan() {
  const { dogs, replaceAll } = useFeedingList();
  const {
    compareBrand,
    compareOwner,
    compareCalories,
    comparePrice,
    compareBagWeight,
    setCompareBrand,
    setCompareOwner,
    setCompareCalories,
    setComparePrice,
    setCompareBagWeight,
  } = useCompareSession();
  const { code, setCode, clearCode } = usePlanCode();

  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const savePlanFn = useServerFn(saveCalculatorPlan);
  const restorePlanFn = useServerFn(restoreCalculatorPlan);

  /** Saves the current plan and returns its code (null when there is nothing to save). */
  const save = useCallback(async (): Promise<string | null> => {
    if (dogs.length === 0) return null;
    setSaving(true);
    try {
      const pets: PlanPet[] = dogs.map((d) => ({
        petName: d.petName,
        breed: d.breed,
        age: d.age,
        sex: d.sex,
        weight: d.weight,
        activityLevel: d.activityLevel,
        size: d.size,
        systemGroup: d.systemGroup,
        productId: d.productId,
        showSupplement: d.showSupplement,
      }));

      const payload: CalculatorPlan = {
        pets,
        compare: {
          brand: compareBrand,
          owner: compareOwner,
          calories: compareCalories,
          price: comparePrice,
          bagWeight: compareBagWeight,
        },
        savedAt: new Date().toISOString(),
      };

      const result = await savePlanFn({ data: payload });
      if (result?.code) {
        setCode(result.code);
        return result.code;
      }
      return null;
    } finally {
      setSaving(false);
    }
  }, [
    dogs,
    compareBrand,
    compareOwner,
    compareCalories,
    comparePrice,
    compareBagWeight,
    savePlanFn,
    setCode,
  ]);

  /** Rebuilds a plan from its code. Returns the plan, or null when no plan matches. */
  const restore = useCallback(
    async (raw: string): Promise<CalculatorPlan | null> => {
      setRestoring(true);
      try {
        const plan = await restorePlanFn({ data: { code: raw } });
        if (!plan) return null;

        // Fresh ids so the restored pets behave like newly entered ones.
        replaceAll(
          plan.pets.map((pet) => ({ ...pet, id: crypto.randomUUID() })),
        );

        if (plan.compare) {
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

        // Keep the code on the plan so a re-printed sheet still carries it.
        setCode(normalizePlanCode(raw));
        return plan;
      } finally {
        setRestoring(false);
      }
    },
    [
      restorePlanFn,
      replaceAll,
      setCode,
      setCompareBrand,
      setCompareOwner,
      setCompareCalories,
      setComparePrice,
      setCompareBagWeight,
    ],
  );

  return { code, saving, restoring, save, restore, clearCode };
}
