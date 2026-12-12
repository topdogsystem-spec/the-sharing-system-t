// Remembers the restore code for the plan currently in the calculator.
//
// There is exactly one code per plan: re-saving updates that same plan in
// place, so the code never changes. The code is stored in localStorage so the
// printed feeding plan can show it. Editing the saved pets no longer throws the
// code away — it marks the plan "dirty" instead, so the printed sheet can say
// the code needs an update before it reflects the latest changes.

import { useCallback, useEffect, useState } from "react";

export const PLAN_CODE_KEY = "tsc:calculator-plan-code";
const PLAN_DIRTY_KEY = "tsc:calculator-plan-dirty";
const PLAN_CODE_EVENT = "calculator-plan-code-changed";
const LIST_EVENT = "feeding-list-changed";

function readCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PLAN_CODE_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

function readDirty(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PLAN_DIRTY_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCode(code: string | null, dirty: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (code) window.localStorage.setItem(PLAN_CODE_KEY, code);
    else window.localStorage.removeItem(PLAN_CODE_KEY);
    if (dirty) window.localStorage.setItem(PLAN_DIRTY_KEY, "1");
    else window.localStorage.removeItem(PLAN_DIRTY_KEY);
  } catch {
    // Storage blocked — the in-memory state still drives the current page.
  }
  window.dispatchEvent(new CustomEvent(PLAN_CODE_EVENT));
}

export function usePlanCode() {
  const [code, setCodeState] = useState<string | null>(null);
  const [dirty, setDirtyState] = useState(false);

  useEffect(() => {
    const sync = () => {
      setCodeState(readCode());
      setDirtyState(readDirty());
    };
    sync();

    window.addEventListener(PLAN_CODE_EVENT, sync);
    window.addEventListener("storage", sync);

    // Editing the saved pets keeps the code — re-saving updates the same plan —
    // but marks it out of date so the printed sheet can say so.
    const markDirty = () => {
      if (!readCode()) return;
      try {
        window.localStorage.setItem(PLAN_DIRTY_KEY, "1");
      } catch {
        // Storage blocked — the in-memory flag below still applies.
      }
      setDirtyState(true);
    };
    window.addEventListener(LIST_EVENT, markDirty);

    return () => {
      window.removeEventListener(PLAN_CODE_EVENT, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener(LIST_EVENT, markDirty);
    };
  }, []);

  const setCode = useCallback((next: string | null) => {
    writeCode(next, false);
    setCodeState(next);
    setDirtyState(false);
  }, []);

  const clearCode = useCallback(() => {
    writeCode(null, false);
    setCodeState(null);
    setDirtyState(false);
  }, []);

  return { code, dirty, setCode, clearCode };
}
