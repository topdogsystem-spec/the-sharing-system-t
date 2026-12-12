// Compact "save my plan" control for the Entered Pets slide-out.
//
// Shows the restore code once a plan has been saved (the same code prints on
// the feeding plan sheet) and lets the member save right before printing. There
// is one code per plan, so re-saving updates that same plan in place.

import { useState } from "react";
import { Check, Copy, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCalculatorPlan } from "@/hooks/useCalculatorPlan";
import { formatPlanCode } from "@/lib/calculator-plan-schema";
import { PlanQrCode } from "@/components/calculator/PlanQrCode";

export type PlanCodeCardProps = {
  /** Number of pets currently in the list — saving needs at least one. */
  petCount: number;
};

export function PlanCodeCard({ petCount }: PlanCodeCardProps) {
  const { code, dirty, saving, save } = useCalculatorPlan();
  const [copied, setCopied] = useState(false);

  async function handleSave() {
    try {
      const saved = await save();
      if (!saved) toast.error("Could not save your plan. Please try again.");
      else if (saved.updated)
        toast.success("Plan updated — your code is unchanged.");
      else toast.success("Plan saved — your code is below.");
    } catch {
      toast.error("Could not save your plan. Please try again.");
    }
  }

  async function copyCode() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(formatPlanCode(code));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked — the code is on screen and on the printed sheet.
    }
  }

  return (
    <div className="rounded-lg border border-border/60 p-3">
      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
        Save This Plan
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Get a short code you can enter later — on any device — to bring back
        every pet and comparison detail. The code also prints on your plan
        sheet, and saving again keeps the same code.
      </p>

      {code ? (
        <div className="mt-2 space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2">
            <span className="font-heading text-base font-extrabold tracking-[0.15em] text-primary">
              {formatPlanCode(code)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1 text-xs"
              onClick={copyCode}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </>
              )}
            </Button>
          </div>
          <div className="flex items-center gap-3 rounded-md border border-border/60 px-3 py-2">
            <PlanQrCode code={code} size={72} />
            <p className="text-[11px] leading-snug text-muted-foreground">
              Scan with your phone to open this plan in the calculator.
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] leading-snug text-muted-foreground">
              {dirty
                ? "Your plan has changed — update it so this code restores your latest pets."
                : "This code restores your latest saved plan."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5"
              onClick={handleSave}
              disabled={saving || petCount === 0}
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving…" : "Update Plan"}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="mt-2 w-full gap-1.5"
          onClick={handleSave}
          disabled={saving || petCount === 0}
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving…" : "Save My Plan"}
        </Button>
      )}
    </div>
  );
}
