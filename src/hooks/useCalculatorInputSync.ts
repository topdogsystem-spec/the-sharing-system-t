// Window-event wiring for the calculator inputs, kept out of the calculator
// component so its render body stays focused on layout.
//
// - "refill-calculator": the saved-pet cards' Edit buttons push a dog's
//   values back into the calculator inputs.
// - "clear-calculator": saving a pet clears the inputs so the previous dog's
//   values don't linger for the next entry, and closes the open panel.

import { useEffect } from "react";
import type { CalculatorPanelKey } from "@/components/calculator/CalculatorPanelDeck";

export type CalculatorInputSyncArgs = {
  setPetName: (v: string) => void;
  setWeight: (v: string) => void;
  setActivityLevel: (v: string) => void;
  /** A saved pet's own size — counts as the member's pick. */
  setSelectedSize: (v: string) => void;
  /** Clears the size back to none, so the calculator picks it again. */
  resetSize: () => void;
  setShowSupplement: (v: boolean) => void;
  setPetBreed: (v: string) => void;
  setPetAge: (v: string) => void;
  setPetSex: (v: "" | "Male" | "Female") => void;
  setSaveAttempted: (v: boolean) => void;
  setPanel: (v: CalculatorPanelKey | null) => void;
  setShowFood: (v: boolean) => void;
  embeddedMode: boolean;
};

export function useCalculatorInputSync(args: CalculatorInputSyncArgs) {
  const {
    setPetName,
    setWeight,
    setActivityLevel,
    setSelectedSize,
    resetSize,
    setShowSupplement,
    setPetBreed,
    setPetAge,
    setPetSex,
    setSaveAttempted,
    setPanel,
    setShowFood,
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
      // The saved pet keeps its size; the next pet starts with none.
      resetSize();
      setPetBreed("");
      setPetAge("");
      setPetSex("");
      setSaveAttempted(false);
      setPanel(embeddedMode ? "compare" : null);
      setShowFood(true);
      setShowSupplement(true);
      // Current-brand details are intentionally left alone here: they persist
      // for the session, so saving a pet doesn't wipe them.
    };
    window.addEventListener("clear-calculator", handler);
    return () => window.removeEventListener("clear-calculator", handler);
  }, [embeddedMode]);
}
