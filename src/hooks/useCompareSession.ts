// Session-scoped persistence for the calculator's "Compare the Cost of Your
// Current Brand" inputs (brand, price per bag, calories, bag weight).
//
// Every field is written to sessionStorage the moment it changes and read back
// synchronously on the client's first render, so a browser refresh restores all
// four values — not just the brand. A module-level memory copy keeps the values
// alive when the browser blocks storage (private mode / sandboxed frames), and
// numeric payloads from older storage are coerced to strings instead of being
// dropped. Share-URL params still win on first load because the calculator
// applies them after this hook hydrates.

import { useCallback, useEffect, useRef, useState } from "react";

export const COMPARE_SESSION_KEY = "tsc:calculator-compare";

// Broadcast so every mounted instance (the calculator's own fields and the
// plan-restore hook) sees a change made by another one.
const COMPARE_SESSION_EVENT = "tsc:compare-session-changed";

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

// Survives storage failures for the life of the page.
let memory: CompareSessionValues | null = null;

function asString(v: unknown): string {
  if (typeof v === "string") return v;
  // Older payloads (or hand-edited storage) may hold numbers — keep them
  // instead of silently blanking the field.
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

function normalize(
  parsed: Partial<CompareSessionValues> | null,
): CompareSessionValues {
  if (!parsed || typeof parsed !== "object") return EMPTY;
  return {
    compareBrand: asString(parsed.compareBrand),
    compareOwner: asString(parsed.compareOwner),
    compareCalories: asString(parsed.compareCalories),
    comparePrice: asString(parsed.comparePrice),
    compareBagWeight: asString(parsed.compareBagWeight),
  };
}

function readSession(): CompareSessionValues {
  if (typeof window === "undefined") return memory ?? EMPTY;
  try {
    const raw = window.sessionStorage.getItem(COMPARE_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CompareSessionValues> | null;
      const values = normalize(parsed);
      memory = values;
      return values;
    }
  } catch {
    // Storage blocked or corrupt — fall through to the memory copy.
  }
  return memory ?? EMPTY;
}

function writeSession(values: CompareSessionValues) {
  memory = values;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(COMPARE_SESSION_KEY, JSON.stringify(values));
  } catch {
    // Storage blocked or full — the memory copy still holds the values.
  }
  // Let every other mounted instance pick the new values up immediately.
  window.dispatchEvent(new CustomEvent(COMPARE_SESSION_EVENT));
}

function sameValues(a: CompareSessionValues, b: CompareSessionValues) {
  return (
    a.compareBrand === b.compareBrand &&
    a.compareOwner === b.compareOwner &&
    a.compareCalories === b.compareCalories &&
    a.comparePrice === b.comparePrice &&
    a.compareBagWeight === b.compareBagWeight
  );
}

export function useCompareSession() {
  // Read synchronously so the very first client render already carries the
  // stored values. The compare panel is collapsed on first paint, so this
  // never produces a hydration mismatch.
  const [values, setValues] = useState<CompareSessionValues>(() =>
    readSession(),
  );
  // Mirrors `values` so a setter can build and persist the next object without
  // waiting for a re-render.
  const valuesRef = useRef(values);
  valuesRef.current = values;

  // The server render has no storage, so pick the stored values up on mount.
  useEffect(() => {
    const reload = () => {
      const stored = readSession();
      if (!sameValues(valuesRef.current, stored)) {
        valuesRef.current = stored;
        setValues(stored);
      }
    };
    reload();
    window.addEventListener(COMPARE_SESSION_EVENT, reload);
    return () => window.removeEventListener(COMPARE_SESSION_EVENT, reload);
  }, []);

  const update = useCallback((patch: Partial<CompareSessionValues>) => {
    const next = { ...valuesRef.current, ...patch };
    valuesRef.current = next;
    writeSession(next);
    setValues(next);
  }, []);

  return {
    ...values,
    setCompareBrand: (v: string) => update({ compareBrand: v }),
    setCompareOwner: (v: string) => update({ compareOwner: v }),
    setCompareCalories: (v: string) => update({ compareCalories: v }),
    setComparePrice: (v: string) => update({ comparePrice: v }),
    setCompareBagWeight: (v: string) => update({ compareBagWeight: v }),
    clearCompare: () => update(EMPTY),
  };
}
