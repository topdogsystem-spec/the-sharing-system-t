// Lets a printed feeding plan's restore code through the Pages early-access
// gate. A prospect who was handed a plan scans its QR code (or opens the link)
// and lands on /calculator?plan=<code>; that code is the credential, so the
// calculator opens for them while a plain visit stays restricted.

import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { restoreCalculatorPlan } from "@/lib/calculator-plans.functions";
import {
  normalizePlanCode,
  PLAN_CODE_LENGTH,
} from "@/lib/calculator-plan-schema";

export type RestoreCodeAccess = "none" | "checking" | "valid";

export function useRestoreCodeAccess(): RestoreCodeAccess {
  const restore = useServerFn(restoreCalculatorPlan);
  const [state, setState] = useState<RestoreCodeAccess>("none");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("plan") ?? params.get("restore");
    if (!raw) return;
    const code = normalizePlanCode(raw);
    if (code.length !== PLAN_CODE_LENGTH) return;

    let live = true;
    setState("checking");
    restore({ data: { code } })
      .then((plan) => {
        if (live) setState(plan ? "valid" : "none");
      })
      .catch(() => {
        if (live) setState("none");
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return state;
}
