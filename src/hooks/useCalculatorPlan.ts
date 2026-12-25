// Save / restore the whole calculator as a short "restore code".
//
// Pet owners who are not members can save everything they entered — every
// saved pet plus the current-brand comparison details — and get back an
// 8-character code. Typing that code later (on any device) rebuilds the plan:
// the saved pets are replaced, the comparison fields are refilled, and the
// carousel jumps to the food the first pet is on.
//
// There is one code per plan: saving again while a code is already held updates
// that same plan in place, so the code never changes and a printed sheet never
// goes stale.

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
  type SavedPlan,
} from "@/lib/calculator-plan-schema";

export function useCalculatorPlan(options?: { contactScoped?: boolean }) {
  // A contact's calculator (the contact manager's Calc Stats tab) saves to that
  // contact, so it must never adopt or show the member's own restore code.
  const contactScoped = options?.contactScoped ?? false;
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
  const { code, dirty, setCode, clearCode } = usePlanCode();

  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const savePlanFn = useServerFn(saveCalculatorPlan);
  const restorePlanFn = useServerFn(restoreCalculatorPlan);

  /**
   * Saves the current plan. When a code is already held the same plan is
   * updated in place, so the code stays the same. Returns null when there is
   * nothing to save.
   *
   * `petsOverride` lets a caller save a list that includes a pet it has just
   * added — the calculator saves the pet and the plan in one action, before the
   * shared feeding list has re-rendered.
   */
  const save = useCallback(
    async (petsOverride?: PlanPet[]): Promise<SavedPlan | null> => {
      const pets: PlanPet[] =
        petsOverride ??
        dogs.map((d) => ({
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
      if (pets.length === 0) return null;
      setSaving(true);
      try {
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

        // A calculator opened from a shared bundle (/b/<token>) writes the plan
        // back to the contact that bundle was sent to, so the member sees the
        // prospect's own pet in the contact manager.
        const shareToken =
          typeof window !== "undefined" &&
          window.location.pathname.startsWith("/b/")
            ? (window.location.pathname.split("/")[2] ?? null)
            : null;

        const result = await savePlanFn({
          data: { plan: payload, code: code ?? null, shareToken },
        });
        if (result?.code) {
          setCode(result.code);
          return result;
        }
        return null;
      } finally {
        setSaving(false);
      }
    },
    [
      dogs,
      code,
      compareBrand,
      compareOwner,
      compareCalories,
      comparePrice,
      compareBagWeight,
      savePlanFn,
      setCode,
    ],
  );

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
        // This also clears the "dirty" flag set by the list swap above. A
        // contact's calculator skips this: that code belongs to the member's
        // own plan, not to the prospect's contact.
        if (!contactScoped) setCode(normalizePlanCode(raw));
        return plan;
      } finally {
        setRestoring(false);
      }
    },
    [
      restorePlanFn,
      replaceAll,
      setCode,
      contactScoped,
      setCompareBrand,
      setCompareOwner,
      setCompareCalories,
      setComparePrice,
      setCompareBagWeight,
    ],
  );

  return { code, dirty, saving, restoring, save, restore, clearCode };
}
