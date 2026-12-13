// Applies the calculator's share-link parameters (?w=&a=&s=&cb=…) on mount,
// then strips them from the address bar so a refresh — or a tab reopened
// later — doesn't re-apply them.

import { useEffect, useRef } from "react";

export type CalculatorShareParamHandlers = {
  setWeight: (v: string) => void;
  setActivityLevel: (v: string) => void;
  setSelectedSize: (v: string) => void;
  setCompareBrand: (v: string) => void;
  setCompareOwner: (v: string) => void;
  setCompareCalories: (v: string) => void;
  setComparePrice: (v: string) => void;
  setCompareBagWeight: (v: string) => void;
};

export function useCalculatorShareParams(
  handlers: CalculatorShareParamHandlers,
) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const w = p.get("w");
    const a = p.get("a");
    const s = p.get("s");
    const cb = p.get("cb");
    const co = p.get("co");
    const cc = p.get("cc");
    const cp = p.get("cp");
    const cw = p.get("cw");
    const sg = p.get("sg");

    const h = ref.current;
    if (w) h.setWeight(w);
    if (a) h.setActivityLevel(a);
    if (s) h.setSelectedSize(s);
    if (cb) h.setCompareBrand(cb);
    if (co) h.setCompareOwner(co);
    if (cc) h.setCompareCalories(cc);
    if (cp) h.setComparePrice(cp);
    if (cw) h.setCompareBagWeight(cw);
    if (sg)
      window.dispatchEvent(
        new CustomEvent("calculator-set-system", { detail: sg }),
      );

    if (w || a || s || cb) {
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
