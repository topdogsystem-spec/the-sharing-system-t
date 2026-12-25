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
//
// A subtree can claim its own store with `CompareScopeProvider` — the contact
// manager gives every contact its own, so the current brand a member prices for
// one prospect never appears in another contact's calculator (or in the
// member's own).

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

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

/** Where a subtree's own comparison values live. */
export type CompareScope = { storageKey: string; eventName: string };

const CompareScopeContext = createContext<CompareScope | null>(null);

/**
 * Gives the subtree its own comparison store — its own storage key and its own
 * change event — so one contact's current brand never reaches another's.
 */
export function CompareScopeProvider({
  storageKey,
  children,
}: {
  storageKey: string;
  children: ReactNode;
}) {
  const value = useMemo<CompareScope>(
    () => ({ storageKey, eventName: `${storageKey}:changed` }),
    [storageKey],
  );
  return (
    <CompareScopeContext.Provider value={value}>
      {children}
    </CompareScopeContext.Provider>
  );
}

// Survives storage failures for the life of the page, one entry per scope.
const memory = new Map<string, CompareSessionValues>();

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

function readSession(storageKey: string): CompareSessionValues {
  if (typeof window === "undefined") return memory.get(storageKey) ?? EMPTY;
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CompareSessionValues> | null;
      const values = normalize(parsed);
      memory.set(storageKey, values);
      return values;
    }
  } catch {
    // Storage blocked or corrupt — fall through to the memory copy.
  }
  return memory.get(storageKey) ?? EMPTY;
}

function writeSession(
  storageKey: string,
  eventName: string,
  values: CompareSessionValues,
) {
  memory.set(storageKey, values);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(values));
  } catch {
    // Storage blocked or full — the memory copy still holds the values.
  }
  // Let every other mounted instance pick the new values up immediately.
  window.dispatchEvent(new CustomEvent(eventName));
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
  const scope = useContext(CompareScopeContext);
  const storageKey = scope?.storageKey ?? COMPARE_SESSION_KEY;
  const eventName = scope?.eventName ?? COMPARE_SESSION_EVENT;

  // Read synchronously so the very first client render already carries the
  // stored values. The compare panel is collapsed on first paint, so this
  // never produces a hydration mismatch.
  const [values, setValues] = useState<CompareSessionValues>(() =>
    readSession(storageKey),
  );
  // Mirrors `values` so a setter can build and persist the next object without
  // waiting for a re-render.
  const valuesRef = useRef(values);
  valuesRef.current = values;

  // Opening another contact swaps in that contact's own values during the same
  // render, so the previous prospect's brand never shows for a frame.
  const [scopeKey, setScopeKey] = useState(storageKey);
  if (scopeKey !== storageKey) {
    const stored = readSession(storageKey);
    setScopeKey(storageKey);
    valuesRef.current = stored;
    setValues(stored);
  }

  // The server render has no storage, so pick the stored values up on mount.
  useEffect(() => {
    const reload = () => {
      const stored = readSession(storageKey);
      if (!sameValues(valuesRef.current, stored)) {
        valuesRef.current = stored;
        setValues(stored);
      }
    };
    reload();
    window.addEventListener(eventName, reload);
    return () => window.removeEventListener(eventName, reload);
  }, [storageKey, eventName]);

  const update = useCallback(
    (patch: Partial<CompareSessionValues>) => {
      const next = { ...valuesRef.current, ...patch };
      valuesRef.current = next;
      writeSession(storageKey, eventName, next);
      setValues(next);
    },
    [storageKey, eventName],
  );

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
