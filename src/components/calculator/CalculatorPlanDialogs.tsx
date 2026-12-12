// Dialogs for the calculator "restore code" feature.
//
// SavePlanDialog shows the code that was just minted (with a copy button).
// RestorePlanDialog takes a code and hands it to the caller, which rebuilds the
// plan and reports whether the code matched anything.

import { useEffect, useState, type FormEvent } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatPlanCode,
  normalizePlanCode,
  PLAN_CODE_LENGTH,
} from "@/lib/calculator-plan-schema";
import { PlanQrCode } from "@/components/calculator/PlanQrCode";

export type SavePlanDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  code: string | null;
  /** True when an existing plan was refreshed, so the code is unchanged. */
  isUpdate?: boolean;
};

export function SavePlanDialog({
  open,
  onOpenChange,
  code,
  isUpdate = false,
}: SavePlanDialogProps) {
  const [copied, setCopied] = useState(false);
  const display = code ? formatPlanCode(code) : "";

  useEffect(() => {
    if (!open) setCopied(false);
  }, [open]);

  async function copyCode() {
    if (!display) return;
    try {
      await navigator.clipboard.writeText(display);
      setCopied(true);
    } catch {
      // Clipboard blocked — the code is on screen and on the printed sheet.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" /> Your plan code
          </DialogTitle>
          <DialogDescription>
            {isUpdate
              ? "Plan updated. This is the same code as before — it now restores your latest pets and comparison details."
              : "Write this code down. Enter it in the calculator on any device to bring back every pet and comparison detail."}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 py-5 text-center">
          <p className="font-heading text-3xl font-extrabold tracking-[0.2em] text-primary">
            {display || "—"}
          </p>
        </div>

        {code && (
          <div className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
            <PlanQrCode code={code} size={88} />
            <p className="text-xs leading-snug text-muted-foreground">
              Scan with your phone to open this plan in the calculator — no
              typing needed.
            </p>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          It also prints on your feeding plan sheet. Codes stay valid for 90
          days from the last time you use them.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            className="flex-1 gap-1.5"
            onClick={copyCode}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" /> Copy code
              </>
            )}
          </Button>
          <Button
            type="button"
            className="flex-1"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type RestorePlanDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Returns true when the code matched a plan and it was restored. */
  onRestore: (code: string) => Promise<boolean>;
};

export function RestorePlanDialog({
  open,
  onOpenChange,
  onRestore,
}: RestorePlanDialogProps) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setValue("");
      setError(null);
      setBusy(false);
    }
  }, [open]);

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
        onOpenChange(false);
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" /> Restore a saved plan
          </DialogTitle>
          <DialogDescription>
            Enter the code from your printed feeding plan to bring back your
            pets and comparison details. This replaces the pets currently in the
            calculator.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <Input
            value={value}
            onChange={(e) => {
              setValue(e.target.value.toUpperCase());
              if (error) setError(null);
            }}
            placeholder="ABCD-EFGH"
            autoFocus
            maxLength={12}
            aria-label="Plan code"
            className="text-center font-heading text-lg font-bold tracking-[0.25em]"
          />

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>
              {busy ? "Restoring…" : "Restore plan"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
