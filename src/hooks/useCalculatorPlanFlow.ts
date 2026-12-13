// Owns the calculator's restore-code flow so the calculator component stays
// focused on the numbers: the plan hook, the QR/URL restore on arrival, the
// silent re-save when the comparison changes, and the two dialogs' state.
//
// Saving a pet saves the whole plan in the same action (`savePet`), and a
// comparison edit re-saves the plan automatically once a code exists — with no
// saved pet there is nothing to attach a comparison to.

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useCalculatorPlan } from "@/hooks/useCalculatorPlan";
import { useFeedingList } from "@/hooks/useFeedingList";
import {
  normalizePlanCode,
  PLAN_CODE_LENGTH,
  type PlanPet,
  type SavedPlan,
} from "@/lib/calculator-plan-schema";
import { buildPlanPet, type PlanPetDraft } from "@/lib/plan-pet";

export type UseCalculatorPlanFlowArgs = {
  compareBrand: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
};

export function useCalculatorPlanFlow({
  compareBrand,
  compareCalories,
  comparePrice,
  compareBagWeight,
}: UseCalculatorPlanFlowArgs) {
  const plan = useCalculatorPlan();
  const { dogs, addDog } = useFeedingList();

  const [saveOpen, setSaveOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [isUpdate, setIsUpdate] = useState(false);

  const restoreRef = useRef(plan.restore);
  restoreRef.current = plan.restore;
  const saveRef = useRef(plan.save);
  saveRef.current = plan.save;
  const urlRestoreStarted = useRef(false);

  // A printed plan sheet carries a QR code that opens /calculator?plan=<code>.
  // Restore it once on arrival, then strip the parameter so a refresh — or a
  // tab reopened later — doesn't rebuild the plan again.
  useEffect(() => {
    if (urlRestoreStarted.current) return;
    urlRestoreStarted.current = true;
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const raw = params.get("plan") ?? params.get("restore");
    if (!raw) return;

    params.delete("plan");
    params.delete("restore");
    const qs = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`,
    );

    const code = normalizePlanCode(raw);
    if (code.length !== PLAN_CODE_LENGTH) {
      toast.error(
        "That plan link is incomplete. Please check the code and try again.",
      );
      return;
    }

    void (async () => {
      try {
        const restored = await restoreRef.current(code);
        if (!restored) {
          toast.error(
            "We couldn't find a plan with that code. It may have expired.",
          );
          return;
        }
        toast.success(
          restored.pets.length === 1
            ? "Plan restored — 1 pet loaded."
            : `Plan restored — ${restored.pets.length} pets loaded.`,
        );
      } catch {
        toast.error(
          "Something went wrong restoring your plan. Please try again.",
        );
      }
    })();
  }, []);

  // The comparison is part of the saved plan, so editing it re-saves the plan
  // automatically — but only once a code exists (at least one pet has been
  // saved). With no saved pet there is nothing to attach a comparison to.
  const compareSignature = `${compareBrand}|${compareCalories}|${comparePrice}|${compareBagWeight}`;
  const lastSavedCompare = useRef<string | null>(null);
  useEffect(() => {
    if (!plan.code || dogs.length === 0) return;
    const hasComparison = Boolean(
      compareBrand.trim() ||
      compareCalories.trim() ||
      comparePrice.trim() ||
      compareBagWeight.trim(),
    );
    if (!hasComparison) return;
    if (lastSavedCompare.current === null) {
      lastSavedCompare.current = compareSignature;
      return;
    }
    if (lastSavedCompare.current === compareSignature) return;
    const timer = setTimeout(() => {
      lastSavedCompare.current = compareSignature;
      void saveRef.current().catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [compareSignature, plan.code, dogs.length]);

  /**
   * Saves the plan with `pet` appended — the pet the calculator has just added.
   * The shared feeding list has not re-rendered yet, so the list is built here.
   */
  const saveWithPet = useCallback(
    async (pet: PlanPet): Promise<SavedPlan | null> => {
      const pets: PlanPet[] = [
        ...dogs.map((d) => ({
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
        })),
        pet,
      ];
      lastSavedCompare.current = compareSignature;
      try {
        const saved = await saveRef.current(pets);
        if (saved) {
          setIsUpdate(saved.updated);
          setSaveOpen(true);
        }
        return saved;
      } catch {
        toast.error("Your pet was saved, but we couldn't save your plan code.");
        return null;
      }
    },
    [dogs, compareSignature],
  );

  /**
   * Saves the pet the calculator holds, then saves the whole plan with it — one
   * action, one popup. Returns false when the pet's details are incomplete.
   */
  const savePet = useCallback(
    async (draft: PlanPetDraft): Promise<boolean> => {
      const pet = buildPlanPet(draft);
      if (!pet) return false;
      addDog(pet);
      toast.success(`${pet.petName} added.`);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("clear-calculator"));
      }
      await saveWithPet(pet);
      return true;
    },
    [addDog, saveWithPet],
  );

  /** Rebuilds a plan from its code. Returns false when no plan matches. */
  const restore = useCallback(async (code: string): Promise<boolean> => {
    const restored = await restoreRef.current(code);
    if (!restored) return false;
    toast.success(
      restored.pets.length === 1
        ? "Plan restored — 1 pet loaded."
        : `Plan restored — ${restored.pets.length} pets loaded.`,
    );
    return true;
  }, []);

  return {
    code: plan.code,
    savePet,
    restore,
    openRestore: () => setRestoreOpen(true),
    dialogs: {
      saveOpen,
      onSaveOpenChange: setSaveOpen,
      restoreOpen,
      onRestoreOpenChange: setRestoreOpen,
      isUpdate,
    },
  };
}
