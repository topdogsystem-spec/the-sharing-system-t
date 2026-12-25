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
import {
  useFeedingList,
  type FeedingDogWithCost,
} from "@/hooks/useFeedingList";
import {
  normalizePlanCode,
  PLAN_CODE_LENGTH,
  type CalculatorPlan,
  type PlanPet,
} from "@/lib/calculator-plan-schema";
import { buildPlanPet, type PlanPetDraft } from "@/lib/plan-pet";

/** The saved pets as plan pets — the pet list a comparison-only save carries. */
function planPetsFrom(dogs: FeedingDogWithCost[]): PlanPet[] {
  return dogs.map((d) => ({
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
}

export type UseCalculatorPlanFlowArgs = {
  compareBrand: string;
  compareOwner: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
  /**
   * Writes the plan somewhere other than the member's own restore code. The
   * contact manager's calculator saves to the prospect's contact instead, so
   * no code is minted and no dialog is shown.
   */
  persist?: (plan: CalculatorPlan) => Promise<boolean>;
};

export function useCalculatorPlanFlow({
  compareBrand,
  compareOwner,
  compareCalories,
  comparePrice,
  compareBagWeight,
  persist,
}: UseCalculatorPlanFlowArgs) {
  const plan = useCalculatorPlan({ contactScoped: Boolean(persist) });
  const { dogs, addDog } = useFeedingList();

  const [saveOpen, setSaveOpen] = useState(false);
  const [isUpdate, setIsUpdate] = useState(false);

  const restoreRef = useRef(plan.restore);
  restoreRef.current = plan.restore;
  const saveRef = useRef(plan.save);
  saveRef.current = plan.save;
  // Held in a ref so a re-render of the panel (a fresh `persist` identity)
  // never restarts the debounced comparison save.
  const persistRef = useRef(persist);
  persistRef.current = persist;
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
  //
  // A contact's calculator keeps its comparison with that contact instead: the
  // member can price the prospect's current brand before sharing, and it is
  // still there the next time that contact is opened. It saves even with no pet
  // on file, because the brand alone is worth keeping.
  const compareSignature = `${compareBrand}|${compareCalories}|${comparePrice}|${compareBagWeight}`;
  const lastSavedCompare = useRef<string | null>(null);
  useEffect(() => {
    if (persist) {
      // The first run only records what is already on file, so opening a
      // contact never writes to it.
      if (lastSavedCompare.current === null) {
        lastSavedCompare.current = compareSignature;
        return;
      }
      if (lastSavedCompare.current === compareSignature) return;
      const timer = setTimeout(() => {
        lastSavedCompare.current = compareSignature;
        const save = persistRef.current;
        if (!save) return;
        void save({
          pets: planPetsFrom(dogs),
          compare: {
            brand: compareBrand,
            owner: compareOwner,
            calories: compareCalories,
            price: comparePrice,
            bagWeight: compareBagWeight,
          },
          savedAt: new Date().toISOString(),
        }).catch(() => {});
      }, 1200);
      return () => clearTimeout(timer);
    }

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
  }, [
    compareSignature,
    plan.code,
    dogs,
    persist,
    compareBrand,
    compareOwner,
    compareCalories,
    comparePrice,
    compareBagWeight,
  ]);

  /**
   * Saves the plan with `pet` appended — the pet the calculator has just added.
   * The shared feeding list has not re-rendered yet, so the list is built here.
   */
  const saveWithPet = useCallback(
    async (pet: PlanPet): Promise<boolean> => {
      const pets: PlanPet[] = [...planPetsFrom(dogs), pet];
      lastSavedCompare.current = compareSignature;

      // A contact-scoped calculator writes the plan to the prospect's contact
      // instead of minting a restore code on the member's own account.
      if (persist) {
        try {
          return await persist({
            pets,
            compare: {
              brand: compareBrand,
              owner: compareOwner,
              calories: compareCalories,
              price: comparePrice,
              bagWeight: compareBagWeight,
            },
            savedAt: new Date().toISOString(),
          });
        } catch {
          toast.error("We couldn't save this pet to the contact.");
          return false;
        }
      }

      try {
        const saved = await saveRef.current(pets);
        if (saved) {
          setIsUpdate(saved.updated);
          setSaveOpen(true);
        }
        return Boolean(saved);
      } catch {
        toast.error("Your pet was saved, but we couldn't save your plan code.");
        return false;
      }
    },
    [
      dogs,
      compareSignature,
      persist,
      compareBrand,
      compareOwner,
      compareCalories,
      comparePrice,
      compareBagWeight,
    ],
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
    code: persist ? null : plan.code,
    savePet,
    restore,
    dialogs: {
      saveOpen,
      onSaveOpenChange: setSaveOpen,
      isUpdate,
    },
  };
}
