// The four action panels that share one slot under the calculator results.
//
// Only one panel is open at a time — the deck animates it open and slides the
// incoming panel in place of the outgoing one, so the panels never stack down
// the page. Building the panel contents here keeps the calculator component
// focused on its inputs and math.

import type { ReactNode } from "react";
import {
  CalculatorPanelDeck,
  type CalculatorPanelKey,
} from "@/components/calculator/CalculatorPanelDeck";
import { CalculatorAddPetPanel } from "@/components/calculator/CalculatorAddPetPanel";
import { CalculatorSavedPetsPanel } from "@/components/calculator/CalculatorSavedPetsPanel";
import { CalculatorRestorePanel } from "@/components/calculator/CalculatorRestorePanel";
import type { SheetData } from "@/hooks/useSheetData";
import type { PlanPetField } from "@/lib/plan-pet";

export type CalculatorActionPanelsProps = {
  /** Which panel is open, or null when all four are closed. */
  active: CalculatorPanelKey | null;
  /** Closes the open panel (used by the pets and restore panels). */
  onClose: () => void;
  petName: string;
  onPetNameChange: (v: string) => void;
  breed: string;
  onBreedChange: (v: string) => void;
  age: string;
  onAgeChange: (v: string) => void;
  sex: "" | "Male" | "Female";
  onSexChange: (v: "Male" | "Female") => void;
  dailyCost: number;
  monthlyCost: number;
  systemName: string;
  bagDescription: string;
  dailyCups: number;
  autoshipDays: number;
  missingFields: PlanPetField[];
  onSave: () => void;
  /** Cancel in the Save This Pet panel — clears the attempted-save outline. */
  onCancelSave: () => void;
  sheet?: SheetData;
  onRestore: (code: string) => Promise<boolean>;
  /** The Compare to Your Brand panel, built by the calculator. */
  comparePanel: ReactNode;
  /** True when the calculator belongs to a saved contact (Calc Stats tab). */
  contactScoped?: boolean;
  /** The feeding plan was printed — the contact manager stamps the contact. */
  onPrintPlan?: () => void;
};

export function CalculatorActionPanels({
  active,
  onClose,
  petName,
  onPetNameChange,
  breed,
  onBreedChange,
  age,
  onAgeChange,
  sex,
  onSexChange,
  dailyCost,
  monthlyCost,
  systemName,
  bagDescription,
  dailyCups,
  autoshipDays,
  missingFields,
  onSave,
  onCancelSave,
  sheet,
  onRestore,
  comparePanel,
  contactScoped = false,
  onPrintPlan,
}: CalculatorActionPanelsProps) {
  return (
    <CalculatorPanelDeck
      active={active}
      panels={{
        save: (
          <CalculatorAddPetPanel
            petName={petName}
            onPetNameChange={onPetNameChange}
            breed={breed}
            onBreedChange={onBreedChange}
            age={age}
            onAgeChange={onAgeChange}
            sex={sex}
            onSexChange={onSexChange}
            dailyCost={dailyCost}
            monthlyCost={monthlyCost}
            systemName={systemName}
            bagDescription={bagDescription}
            dailyCups={dailyCups}
            autoshipDays={autoshipDays}
            missingFields={missingFields}
            onSave={onSave}
            onCancel={onCancelSave}
          />
        ),
        pets: sheet ? (
          <CalculatorSavedPetsPanel
            sheet={sheet}
            onClose={onClose}
            contactScoped={contactScoped}
            onPrintPlan={onPrintPlan}
          />
        ) : null,
        restore: (
          <CalculatorRestorePanel onRestore={onRestore} onClose={onClose} />
        ),
        compare: comparePanel,
      }}
    />
  );
}
