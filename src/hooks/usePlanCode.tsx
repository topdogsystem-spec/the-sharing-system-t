// Remembers the restore code for the plan currently in the calculator.
//
// There is exactly one code per plan: re-saving updates that same plan in
// place, so the code never changes. The code is stored in localStorage so the
// printed feeding plan can show it. Editing the saved pets no longer throws the
// code away — it marks the plan "dirty" instead, so the printed sheet can say
// the code needs an update before it reflects the latest changes.
//
// A subtree can claim its own code with `PlanCodeScopeProvider` — a calculator
// shared to a prospect does, so the member's own code never shows up in it and
// the prospect's code stays with that link instead of overwriting the member's.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const PLAN_CODE_KEY = "tsc:calculator-plan-code";
const PLAN_DIRTY_KEY = "tsc:calculator-plan-dirty";
const PLAN_CODE_EVENT = "calculator-plan-code-changed";
const LIST_EVENT = "feeding-list-changed";

/** Where a subtree's own restore code lives. */
export type PlanCodeScope = {
  storageKey: string;
  dirtyKey: string;
  eventName: string;
  /** The feeding-list event that marks this code out of date. */
  listEventName: string;
};

const DEFAULT_SCOPE: PlanCodeScope = {
  storageKey: PLAN_CODE_KEY,
  dirtyKey: PLAN_DIRTY_KEY,
  eventName: PLAN_CODE_EVENT,
  listEventName: LIST_EVENT,
};

const PlanCodeScopeContext = createContext<PlanCodeScope | null>(null);

/**
 * Gives the subtree its own restore code — its own storage keys and change
 * events — so one calculator's code never reaches another's.
 *
 * `listEventName` is the change event of the feeding list this code belongs to,
 * so editing that list still marks the code out of date.
 */
export function PlanCodeScopeProvider({
  storageKey,
  listEventName,
  children,
}: {
  storageKey: string;
  listEventName?: string;
  children: ReactNode;
}) {
  const value = useMemo<PlanCodeScope>(
    () => ({
      storageKey,
      dirtyKey: `${storageKey}:dirty`,
      eventName: `${storageKey}:changed`,
      listEventName: listEventName ?? LIST_EVENT,
    }),
    [storageKey, listEventName],
  );
  return (
    <PlanCodeScopeContext.Provider value={value}>
      {children}
    </PlanCodeScopeContext.Provider>
  );
}

function readCode(scope: PlanCodeScope): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(scope.storageKey);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

function readDirty(scope: PlanCodeScope): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(scope.dirtyKey) === "1";
  } catch {
    return false;
  }
}

function writeCode(scope: PlanCodeScope, code: string | null, dirty: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (code) window.localStorage.setItem(scope.storageKey, code);
    else window.localStorage.removeItem(scope.storageKey);
    if (dirty) window.localStorage.setItem(scope.dirtyKey, "1");
    else window.localStorage.removeItem(scope.dirtyKey);
  } catch {
    // Storage blocked — the in-memory state still drives the current page.
  }
  window.dispatchEvent(new CustomEvent(scope.eventName));
}

export function usePlanCode() {
  const scope = useContext(PlanCodeScopeContext) ?? DEFAULT_SCOPE;
  const [code, setCodeState] = useState<string | null>(null);
  const [dirty, setDirtyState] = useState(false);

  useEffect(() => {
    const sync = () => {
      setCodeState(readCode(scope));
      setDirtyState(readDirty(scope));
    };
    sync();

    window.addEventListener(scope.eventName, sync);
    window.addEventListener("storage", sync);

    // Editing the saved pets keeps the code — re-saving updates the same plan —
    // but marks it out of date so the printed sheet can say so.
    const markDirty = () => {
      if (!readCode(scope)) return;
      try {
        window.localStorage.setItem(scope.dirtyKey, "1");
      } catch {
        // Storage blocked — the in-memory flag below still applies.
      }
      setDirtyState(true);
    };
    window.addEventListener(scope.listEventName, markDirty);

    return () => {
      window.removeEventListener(scope.eventName, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener(scope.listEventName, markDirty);
    };
  }, [scope]);

  const setCode = useCallback(
    (next: string | null) => {
      writeCode(scope, next, false);
      setCodeState(next);
      setDirtyState(false);
    },
    [scope],
  );

  const clearCode = useCallback(() => {
    writeCode(scope, null, false);
    setCodeState(null);
    setDirtyState(false);
  }, [scope]);

  return { code, dirty, setCode, clearCode };
}
