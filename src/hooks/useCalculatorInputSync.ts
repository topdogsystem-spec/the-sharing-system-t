// Window-event wiring for the calculator inputs, kept out of the calculator
// component so its render body stays focused on layout.
//
// - "refill-calculator": the saved-pet dialog's Edit buttons push a dog's
//   values back into the calculator inputs.
// - "clear-calculator": saving a pet clears the inputs so the previous dog's
//   values don't linger for the next entry.

import { useEffect } from "react";

export type CalculatorInputSyncArgs = {
  setPetName: (v: string) => void;
  setWeight: (v: string) => void;
  setActivityLevel: (v: string) => void;
  setSelectedSize: (v: string) => void;
  setShowSupplement: (v: boolean) => void;
  setPetBreed: (v: string) => void;
  setPetAge: (v: string) => void;
  setPetSex: (v: "" | "Male" | "Female") => void;
  setSaveAttempted: (v: boolean) => void;
  setShowInlineCompare: (v: boolean) => void;
  setShowFood: (v: boolean) => void;
  setShowAddPet: (v: boolean) => void;
  embeddedMode: boolean;
};

export function useCalculatorInputSync(args: CalculatorInputSyncArgs) {
  const {
    setPetName,
    setWeight,
    setActivityLevel,
    setSelectedSize,
    setShowSupplement,
    setPetBreed,
    setPetAge,
    setPetSex,
    setSaveAttempted,
    setShowInlineCompare,
    setShowFood,
    setShowAddPet,
    embeddedMode,
  } = args;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        petName?: string;
        name?: string;
        weight: string;
        activityLevel: string;
        size: string;
        showSupplement?: boolean;
      } | null;
      if (!detail) return;
      if (typeof detail.petName === "string") setPetName(detail.petName);
      else if (typeof detail.name === "string") setPetName(detail.name);
      if (typeof detail.weight === "string") setWeight(detail.weight);
      if (typeof detail.activityLevel === "string")
        setActivityLevel(detail.activityLevel);
      if (typeof detail.size === "string") setSelectedSize(detail.size);
      if (typeof detail.showSupplement === "boolean")
        setShowSupplement(detail.showSupplement);
    };
    window.addEventListener("refill-calculator", handler);
    return () => window.removeEventListener("refill-calculator", handler);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = () => {
      setPetName("");
      setWeight("");
      setActivityLevel("");
      setPetBreed("");
      setPetAge("");
      setPetSex("");
      setSaveAttempted(false);
      setShowInlineCompare(embeddedMode);
      setShowFood(true);
      setShowSupplement(true);
      setShowAddPet(false);
      // Current-brand details are intentionally left alone here: they persist
      // for the session, so saving a pet doesn't wipe them.
    };
    window.addEventListener("clear-calculator", handler);
    return () => window.removeEventListener("clear-calculator", handler);
  }, [embeddedMode]);
}
