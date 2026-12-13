// Renders the calculator's two restore-code dialogs in one element, so the
// calculator component only mounts a single node for the whole plan flow.

import {
  RestorePlanDialog,
  SavePlanDialog,
} from "@/components/calculator/CalculatorPlanDialogs";

export type CalculatorPlanFlowDialogsProps = {
  saveOpen: boolean;
  onSaveOpenChange: (open: boolean) => void;
  restoreOpen: boolean;
  onRestoreOpenChange: (open: boolean) => void;
  code: string | null;
  /** True when an existing plan was refreshed, so the code is unchanged. */
  isUpdate: boolean;
  /** Returns true when the code matched a plan and it was restored. */
  onRestore: (code: string) => Promise<boolean>;
};

export function CalculatorPlanFlowDialogs({
  saveOpen,
  onSaveOpenChange,
  restoreOpen,
  onRestoreOpenChange,
  code,
  isUpdate,
  onRestore,
}: CalculatorPlanFlowDialogsProps) {
  return (
    <>
      <SavePlanDialog
        open={saveOpen}
        onOpenChange={onSaveOpenChange}
        code={code}
        isUpdate={isUpdate}
      />
      <RestorePlanDialog
        open={restoreOpen}
        onOpenChange={onRestoreOpenChange}
        onRestore={onRestore}
      />
    </>
  );
}
