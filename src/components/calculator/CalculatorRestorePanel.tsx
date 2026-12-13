// Inline "Restore a Plan" panel that slides open inside the calculator card.
// Entering a saved plan's code rebuilds every pet and comparison detail; the
// panel closes itself once the code matches.

import { useState, type FormEvent } from "react";
import { KeyRound, X } from "lucide-react";
import {
  normalizePlanCode,
  PLAN_CODE_LENGTH,
} from "@/lib/calculator-plan-schema";

export type CalculatorRestorePanelProps = {
  /** Returns true when the code matched a plan and it was restored. */
  onRestore: (code: string) => Promise<boolean>;
  onClose: () => void;
};

export function CalculatorRestorePanel({
  onRestore,
  onClose,
}: CalculatorRestorePanelProps) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const code = normalizePlanCode(value);
    if (code.length !== PLAN_CODE_LENGTH) {
      setError("Enter the 8-character code from your printed plan.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ok = await onRestore(code);
      if (ok) {
        setValue("");
        onClose();
      } else {
        setError(
          "We couldn't find a plan with that code. Check the code and try again.",
        );
      }
    } catch {
      setError("Something went wrong restoring your plan. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/15 bg-black/20 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#e86c1c] sm:text-xs">
          <KeyRound className="h-3.5 w-3.5" />
          Restore a saved plan
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close restore plan form"
          className="-mt-1 shrink-0 rounded-full p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2 text-xs text-white/70">
        Enter the code from your printed feeding plan to bring back your pets
        and comparison details. This replaces the pets currently in the
        calculator.
      </p>

      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value.toUpperCase());
            if (error) setError(null);
          }}
          placeholder="ABCD-EFGH"
          maxLength={12}
          aria-label="Plan code"
          className="h-10 w-full min-w-0 rounded-xl border border-white/15 bg-black/25 px-3 text-center font-heading text-sm font-bold tracking-[0.25em] text-white placeholder:text-white/40 focus:border-[#e86c1c] focus:outline-hidden sm:flex-1"
        />
        <div className="flex flex-row gap-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-[#e86c1c] px-5 py-2.5 text-[11px] font-bold text-white shadow-sm transition-all hover:opacity-95 active:scale-95 disabled:opacity-60 sm:text-xs"
          >
            {busy ? "Restoring…" : "Restore plan"}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-[11px] font-bold text-white shadow-sm transition-all hover:bg-white/20 active:scale-95 disabled:opacity-60 sm:text-xs"
          >
            Cancel
          </button>
        </div>
      </form>

      {error && (
        <p className="mt-2 text-[11px] font-semibold text-red-300">{error}</p>
      )}
    </div>
  );
}
