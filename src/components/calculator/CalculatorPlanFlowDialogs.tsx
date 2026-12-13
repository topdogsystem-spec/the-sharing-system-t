// Renders the calculator's plan-code popup. The restore flow is now an inline
// panel inside the calculator card, so only the "your plan code" dialog lives
// here.

import { SavePlanDialog } from "@/components/calculator/CalculatorPlanDialogs";

export type CalculatorPlanFlowDialogsProps = {
  saveOpen: boolean;
  onSaveOpenChange: (open: boolean) => void;
  code: string | null;
  /** True when an existing plan was refreshed, so the code is unchanged. */
  isUpdate: boolean;
};

export function CalculatorPlanFlowDialogs({
  saveOpen,
  onSaveOpenChange,
  code,
  isUpdate,
}: CalculatorPlanFlowDialogsProps) {
  return (
    <SavePlanDialog
      open={saveOpen}
      onOpenChange={onSaveOpenChange}
      code={code}
      isUpdate={isUpdate}
    />
  );
}
