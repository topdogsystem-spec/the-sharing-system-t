// Multi-dog feeding list persisted to localStorage. Each entry stores the
// manual pet fields (name, breed, age, sex) plus a snapshot of the calculator
// inputs at save time (weight, activityLevel, size) and the computed daily
// feeding cost. The hook recomputes each dog's cost from its stored inputs
// and the current product data, and exposes combined daily/monthly totals.
//
// Per the chosen design: each dog keeps its OWN manual size selection
// (captured at save), so individual costs use each dog's own size. The
// combined total is the sum of individual costs — no shared-bag upgrade.

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  calculateDailyCost,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";

export type FeedingDog = {
  id: string;
  petName: string;
  breed: string;
  age: string;
  sex: "Male" | "Female";
  // Calculator snapshot captured at save time.
  weight: string;
  activityLevel: string;
  size: string;
  // Whether the supplement was included when this dog was saved. The
  // recomputed cost reflects this: food + supplement when true, food only
  // when false (supplement can never be selected by itself).
  showSupplement: boolean;
};

export type FeedingDogWithCost = FeedingDog & {
  dailyCost: number;
  monthlyCost: number;
};

const STORAGE_KEY = "feedingDogs";

function loadDogs(): FeedingDog[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedingDog[]) : [];
  } catch {
    return [];
  }
}

function saveDogs(dogs: FeedingDog[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(dogs));
}

export type UseFeedingListArgs = {
  availableSizes: SizeOption[];
  supplementContainers: SupplementContainer[];
  premiumKcalCup: number;
  premiumBagWeightLbs: number;
  premiumBagPrice: number;
  premiumSystemPrice: number;
  productId?: number;
};

export function useFeedingList({
  availableSizes,
  supplementContainers,
  premiumKcalCup,
  premiumBagWeightLbs,
  premiumBagPrice,
  premiumSystemPrice,
  productId,
}: UseFeedingListArgs) {
  const [dogs, setDogs] = useState<FeedingDog[]>([]);

  useEffect(() => {
    setDogs(loadDogs());
  }, []);

  const addDog = useCallback((dog: Omit<FeedingDog, "id">) => {
    const newDog: FeedingDog = { ...dog, id: crypto.randomUUID() };
    setDogs((prev) => {
      const next = [...prev, newDog];
      saveDogs(next);
      return next;
    });
    return newDog;
  }, []);

  const updateDog = useCallback((id: string, dog: Omit<FeedingDog, "id">) => {
    setDogs((prev) => {
      const next = prev.map((d) => (d.id === id ? { ...dog, id } : d));
      saveDogs(next);
      return next;
    });
  }, []);

  const deleteDog = useCallback((id: string) => {
    setDogs((prev) => {
      const next = prev.filter((d) => d.id !== id);
      saveDogs(next);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    setDogs([]);
    saveDogs([]);
  }, []);

  // Recompute each dog's cost from its stored inputs + current product data.
  const dogsWithCost = useMemo<FeedingDogWithCost[]>(() => {
    return dogs.map((d) => {
      const sizeRow = availableSizes.find((s) => s.label === d.size);
      const kcalCup = sizeRow?.kcalCup || premiumKcalCup;
      const bagWeight = sizeRow?.bagWeightLbs || premiumBagWeightLbs;
      const bagPrice = sizeRow?.bagPrice || premiumBagPrice;
      const res = calculateDailyCost(
        d.weight,
        d.activityLevel,
        kcalCup,
        bagWeight,
        bagPrice,
        premiumSystemPrice,
        d.size,
        supplementContainers,
        productId,
      );
      // Reflect this dog's saved supplement toggle: food + supplement when
      // true, food only when false (supplement can never stand alone).
      const dailyCost = res
        ? d.showSupplement
          ? res.dailyCost
          : res.foodDailyCost
        : 0;
      return { ...d, dailyCost, monthlyCost: dailyCost * 30 };
    });
  }, [
    dogs,
    availableSizes,
    supplementContainers,
    premiumKcalCup,
    premiumBagWeightLbs,
    premiumBagPrice,
    premiumSystemPrice,
    productId,
  ]);

  const totalDaily = useMemo(
    () => dogsWithCost.reduce((sum, d) => sum + d.dailyCost, 0),
    [dogsWithCost],
  );
  const totalMonthly = useMemo(
    () => dogsWithCost.reduce((sum, d) => sum + d.monthlyCost, 0),
    [dogsWithCost],
  );

  return {
    dogs: dogsWithCost,
    addDog,
    updateDog,
    deleteDog,
    clearAll,
    totalDaily,
    totalMonthly,
  };
}
