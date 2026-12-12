// Reads calculator share params (?w=&a=&s=&cb=&co=&cc=&cp=&cw=&sg=) once on
// mount, applies them to the calculator inputs, then strips them from the URL.
// Also builds the shareable URL for the current calculator state.

import { useEffect, useMemo, useRef } from "react";

export type CalculatorShareSetters = {
  setWeight: (v: string) => void;
  setActivityLevel: (v: string) => void;
  setSelectedSize: (v: string) => void;
  setCompareBrand: (v: string) => void;
  setCompareOwner: (v: string) => void;
  setCompareCalories: (v: string) => void;
  setComparePrice: (v: string) => void;
  setCompareBagWeight: (v: string) => void;
};

export function useCalculatorShareParams(setters: CalculatorShareSetters) {
  const settersRef = useRef(setters);
  settersRef.current = setters;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const s = settersRef.current;
    const p = new URLSearchParams(window.location.search);
    const w = p.get("w");
    const a = p.get("a");
    const size = p.get("s");
    const cb = p.get("cb");
    const co = p.get("co");
    const cc = p.get("cc");
    const cp = p.get("cp");
    const cw = p.get("cw");
    const sg = p.get("sg");

    if (w) s.setWeight(w);
    if (a) s.setActivityLevel(a);
    if (size) s.setSelectedSize(size);
    if (cb) s.setCompareBrand(cb);
    if (co) s.setCompareOwner(co);
    if (cc) s.setCompareCalories(cc);
    if (cp) s.setComparePrice(cp);
    if (cw) s.setCompareBagWeight(cw);
    if (sg) {
      window.dispatchEvent(
        new CustomEvent("calculator-set-system", { detail: sg }),
      );
    }

    if (w || a || size || cb) {
      ["w", "a", "s", "cb", "co", "cc", "cp", "cw", "sg", "p", "picks"].forEach(
        (k) => p.delete(k),
      );
      const qs = p.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${qs ? `?${qs}` : ""}`,
      );
    }
  }, []);
}

export type CalculatorShareUrlParams = {
  weight: string;
  activityLevel: string;
  selectedSize: string;
  systemGroup?: string;
  compareBrand: string;
  compareOwner: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
  productId?: number;
};

export function useCalculatorShareUrl(params: CalculatorShareUrlParams) {
  const {
    weight,
    activityLevel,
    selectedSize,
    systemGroup,
    compareBrand,
    compareOwner,
    compareCalories,
    comparePrice,
    compareBagWeight,
    productId,
  } = params;

  return useMemo(() => {
    if (typeof window === "undefined") return "";
    const q = new URLSearchParams();
    if (weight) q.set("w", weight);
    if (activityLevel) q.set("a", activityLevel);
    if (selectedSize) q.set("s", selectedSize);
    if (systemGroup) q.set("sg", systemGroup);
    if (compareBrand) q.set("cb", compareBrand);
    if (compareOwner) q.set("co", compareOwner);
    if (compareCalories) q.set("cc", compareCalories);
    if (comparePrice) q.set("cp", comparePrice);
    if (compareBagWeight) q.set("cw", compareBagWeight);
    if (productId != null) q.set("p", String(productId));
    return `${window.location.origin}${window.location.pathname}?${q.toString()}`;
  }, [
    weight,
    activityLevel,
    selectedSize,
    systemGroup,
    compareBrand,
    compareOwner,
    compareCalories,
    comparePrice,
    compareBagWeight,
    productId,
  ]);
}
