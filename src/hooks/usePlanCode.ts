// Remembers the restore code for the plan currently in the calculator.
//
// The code is stored in localStorage so the printed feeding plan can show it,
// and it is cleared the moment the saved-pet list changes — otherwise a sheet
// printed after an edit would carry a code that restores an older snapshot.

import { useCallback, useEffect, useState } from "react";

export const PLAN_CODE_KEY = "tsc:calculator-plan-code";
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

function writeCode(code: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (code) window.localStorage.setItem(PLAN_CODE_KEY, code);
    else window.localStorage.removeItem(PLAN_CODE_KEY);
  } catch {
    // Storage blocked — the in-memory state still drives the current page.
  }
  window.dispatchEvent(new CustomEvent(PLAN_CODE_EVENT));
}

export function usePlanCode() {
  const [code, setCodeState] = useState<string | null>(null);

  useEffect(() => {
    setCodeState(readCode());

    const reload = () => setCodeState(readCode());
    window.addEventListener(PLAN_CODE_EVENT, reload);
    window.addEventListener("storage", reload);

    // Any change to the saved pets makes a previously saved code stale.
    const invalidate = () => {
      writeCode(null);
      setCodeState(null);
    };
    window.addEventListener(LIST_EVENT, invalidate);

    return () => {
      window.removeEventListener(PLAN_CODE_EVENT, reload);
      window.removeEventListener("storage", reload);
      window.removeEventListener(LIST_EVENT, invalidate);
    };
  }, []);

  const setCode = useCallback((next: string | null) => {
    writeCode(next);
    setCodeState(next);
  }, []);

  const clearCode = useCallback(() => {
    writeCode(null);
    setCodeState(null);
  }, []);

  return { code, setCode, clearCode };
}
