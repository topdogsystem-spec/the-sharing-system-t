// Save / restore controls for the calculator's "restore code" feature.
//
// Self-contained on purpose: it owns the plan hook, the two dialogs, and the
// footer row, so the calculator itself only mounts one element. A pet owner who
// is not a member can save everything they entered and get an 8-character code
// back; typing that code later rebuilds the plan on any device. There is one
// code per plan — saving again updates that same plan in place.

import { useEffect, useRef, useState } from "react";
import { KeyRound, Save } from "lucide-react";
import { toast } from "sonner";
import { useCalculatorPlan } from "@/hooks/useCalculatorPlan";
import { useFeedingList } from "@/hooks/useFeedingList";
import {
  normalizePlanCode,
  PLAN_CODE_LENGTH,
} from "@/lib/calculator-plan-schema";
import {
  RestorePlanDialog,
  SavePlanDialog,
} from "@/components/calculator/CalculatorPlanDialogs";

export function CalculatorPlanControls() {
  const { dogs } = useFeedingList();
  const plan = useCalculatorPlan();
  const [showSave, setShowSave] = useState(false);
  const [showRestore, setShowRestore] = useState(false);
  const [savedWasUpdate, setSavedWasUpdate] = useState(false);

  // A printed plan sheet carries a QR code that opens /calculator?plan=<code>.
  // Restore it once on arrival, then strip the parameter so a refresh — or a
  // tab reopened later — doesn't rebuild the plan again.
  const restoreRef = useRef(plan.restore);
  restoreRef.current = plan.restore;
  const urlRestoreStarted = useRef(false);

  useEffect(() => {
    if (urlRestoreStarted.current) return;
    urlRestoreStarted.current = true;
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const raw = params.get("plan") ?? params.get("restore");
    if (!raw) return;

    params.delete("plan");
    params.delete("restore");
    const qs = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`,
    );

    const code = normalizePlanCode(raw);
    if (code.length !== PLAN_CODE_LENGTH) {
      toast.error(
        "That plan link is incomplete. Please check the code and try again.",
      );
      return;
    }

    void (async () => {
      try {
        const restored = await restoreRef.current(code);
        if (!restored) {
          toast.error(
            "We couldn't find a plan with that code. It may have expired.",
          );
          return;
        }
        toast.success(
          restored.pets.length === 1
            ? "Plan restored — 1 pet loaded."
            : `Plan restored — ${restored.pets.length} pets loaded.`,
        );
      } catch {
        toast.error(
          "Something went wrong restoring your plan. Please try again.",
        );
      }
    })();
  }, []);

  async function handleSave() {
    if (dogs.length === 0) {
      toast.error("Add a pet to the calculator first.");
      return;
    }
    try {
      const saved = await plan.save();
      if (saved) {
        setSavedWasUpdate(saved.updated);
        setShowSave(true);
      } else {
        toast.error("Could not save your plan. Please try again.");
      }
    } catch {
      toast.error("Could not save your plan. Please try again.");
    }
  }

  async function handleRestore(code: string) {
    const restored = await plan.restore(code);
    if (!restored) return false;
    toast.success(
      restored.pets.length === 1
        ? "Plan restored — 1 pet loaded."
        : `Plan restored — ${restored.pets.length} pets loaded.`,
    );
    return true;
  }

  return (
    <>
      <div className="mt-5 flex flex-col gap-2.5 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] leading-snug text-white/60">
          Save your plan to get a short code — enter it later on any device to
          bring every pet back. Saving again keeps the same code.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handleSave}
            disabled={plan.saving || dogs.length === 0}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition-all hover:bg-white/20 active:scale-95 shadow-sm disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            <Save className="h-3.5 w-3.5" />
            {plan.saving
              ? "Saving…"
              : plan.code
                ? "Update Plan"
                : "Save My Plan"}
          </button>
          <button
            type="button"
            onClick={() => setShowRestore(true)}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-transparent px-4 py-2.5 text-xs font-bold text-white/90 transition-all hover:bg-white/10 active:scale-95 shadow-sm sm:text-sm"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Restore a Plan
          </button>
        </div>
      </div>

      <SavePlanDialog
        open={showSave}
        onOpenChange={setShowSave}
        code={plan.code}
        isUpdate={savedWasUpdate}
      />
      <RestorePlanDialog
        open={showRestore}
        onOpenChange={setShowRestore}
        onRestore={handleRestore}
      />
    </>
  );
}
