// Pet entry for the calculator: the window events that refill or clear the
// inputs, plus the "Save Pet" action that writes the pet into the feeding list
// and resets the calculator for the next one.

import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import type { FeedingDog } from "@/hooks/useFeedingList";

export type CalculatorInputSetters = {
  setPetName: (v: string) => void;
  setWeight: (v: string) => void;
  setActivityLevel: (v: string) => void;
  setSelectedSize: (v: string) => void;
  setPetBreed: (v: string) => void;
  setPetAge: (v: string) => void;
  setPetSex: (v: "Male" | "Female") => void;
  setShowFood: (v: boolean) => void;
  setShowSupplement: (v: boolean) => void;
  setShowInlineCompare: (v: boolean) => void;
};

export type CalculatorPetDraft = {
  petName: string;
  petBreed: string;
  petAge: string;
  petSex: "Male" | "Female";
  weight: string;
  hasWeight: boolean;
  activityLevel: string;
  selectedSize: string;
  systemGroup?: string;
  productId?: number;
  showSupplement: boolean;
};

export type UseCalculatorPetEntryArgs = {
  embeddedMode: boolean;
  inputs: CalculatorInputSetters;
  pet: CalculatorPetDraft;
  addDog: (dog: Omit<FeedingDog, "id">) => unknown;
  setShowAddPet: (v: boolean) => void;
};

export function useCalculatorPetEntry(args: UseCalculatorPetEntryArgs) {
  const argsRef = useRef(args);
  argsRef.current = args;

  // "refill-calculator" — pull a saved dog's values back into the inputs so
  // the member can edit them.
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
      const { inputs } = argsRef.current;
      if (typeof detail.petName === "string") inputs.setPetName(detail.petName);
      else if (typeof detail.name === "string") inputs.setPetName(detail.name);
      if (typeof detail.weight === "string") inputs.setWeight(detail.weight);
      if (typeof detail.activityLevel === "string")
        inputs.setActivityLevel(detail.activityLevel);
      if (typeof detail.size === "string") inputs.setSelectedSize(detail.size);
      if (typeof detail.showSupplement === "boolean")
        inputs.setShowSupplement(detail.showSupplement);
    };
    window.addEventListener("refill-calculator", handler);
    return () => window.removeEventListener("refill-calculator", handler);
  }, []);

  // "clear-calculator" — reset the inputs after a pet is saved so the previous
  // dog's values don't linger for the next entry. Current-brand details are
  // intentionally left alone: they persist for the session.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = () => {
      const { inputs, embeddedMode } = argsRef.current;
      inputs.setPetName("");
      inputs.setWeight("");
      inputs.setActivityLevel("");
      inputs.setPetBreed("");
      inputs.setPetAge("");
      inputs.setPetSex("Male");
      inputs.setShowInlineCompare(embeddedMode);
      inputs.setShowFood(true);
      inputs.setShowSupplement(true);
    };
    window.addEventListener("clear-calculator", handler);
    return () => window.removeEventListener("clear-calculator", handler);
  }, []);

  const savePetFromCalc = useCallback(() => {
    const { pet, addDog, setShowAddPet } = argsRef.current;
    const name = pet.petName.trim();
    if (!name) {
      toast.error("Pet name is required.");
      return;
    }
    if (!pet.hasWeight) {
      toast.error("Enter your dog's weight.");
      return;
    }
    if (!pet.activityLevel) {
      toast.error("Select an activity level.");
      return;
    }
    addDog({
      petName: name,
      breed: pet.petBreed.trim(),
      age: pet.petAge.trim(),
      sex: pet.petSex,
      weight: pet.weight,
      activityLevel: pet.activityLevel,
      size: pet.selectedSize,
      systemGroup: pet.systemGroup ?? "all_life_stage",
      productId: pet.productId,
      showSupplement: pet.showSupplement,
    });
    toast.success(`${name} added.`);
    setShowAddPet(false);
    window.dispatchEvent(new CustomEvent("clear-calculator"));
  }, []);

  return { savePetFromCalc };
}
