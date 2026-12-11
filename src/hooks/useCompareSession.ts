// Session-scoped persistence for the calculator's "Compare the Cost of Your
// Current Brand" inputs (brand, price per bag, calories, bag weight).
//
// The values live in sessionStorage so a member can switch nutritional
// systems, save pets, reload the page, or move between the calculator pages
// without retyping their current brand. They disappear when the browser
// session ends. Share-URL params still win on first load because the
// calculator applies them after this hook hydrates.

import { useEffect, useState } from "react";

export const COMPARE_SESSION_KEY = "tsc:calculator-compare";

export type CompareSessionValues = {
  compareBrand: string;
  compareOwner: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
};

const EMPTY: CompareSessionValues = {
  compareBrand: "",
  compareOwner: "",
  compareCalories: "",
  comparePrice: "",
  compareBagWeight: "",
};

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function readSession(): CompareSessionValues {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.sessionStorage.getItem(COMPARE_SESSION_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<CompareSessionValues> | null;
    if (!parsed || typeof parsed !== "object") return EMPTY;
    return {
      compareBrand: asString(parsed.compareBrand),
      compareOwner: asString(parsed.compareOwner),
      compareCalories: asString(parsed.compareCalories),
      comparePrice: asString(parsed.comparePrice),
      compareBagWeight: asString(parsed.compareBagWeight),
    };
  } catch {
    return EMPTY;
  }
}

export function useCompareSession() {
  const [values, setValues] = useState<CompareSessionValues>(EMPTY);
  const [hydrated, setHydrated] = useState(false);

  // Server render always starts empty; restore the session values on mount.
  useEffect(() => {
    setValues(readSession());
    setHydrated(true);
  }, []);

  // Persist every change once the initial restore has happened (so the first
  // render never overwrites stored values with blanks).
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        COMPARE_SESSION_KEY,
        JSON.stringify(values),
      );
    } catch {
      // Storage blocked or full — the calculator still works in memory.
    }
  }, [hydrated, values]);

  return {
    ...values,
    setCompareBrand: (v: string) =>
      setValues((p) => ({ ...p, compareBrand: v })),
    setCompareOwner: (v: string) =>
      setValues((p) => ({ ...p, compareOwner: v })),
    setCompareCalories: (v: string) =>
      setValues((p) => ({ ...p, compareCalories: v })),
    setComparePrice: (v: string) =>
      setValues((p) => ({ ...p, comparePrice: v })),
    setCompareBagWeight: (v: string) =>
      setValues((p) => ({ ...p, compareBagWeight: v })),
    clearCompare: () => setValues(EMPTY),
  };
}
