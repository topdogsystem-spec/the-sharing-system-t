// The "Compare to Your Brand" panel of the calculator's action deck.
//
// Wraps CalculatorCompareSection so the calculator only has to hand over the
// current-brand values, their setters, and the comparison result — the section
// itself keeps its own layout, styling, and dialogs.

import { CalculatorCompareSection } from "@/components/CalculatorCompareSection";
import { useCalculatorCompare } from "@/hooks/useCalculatorCompare";

export type CalculatorComparePanelProps = {
  compareBrand: string;
  compareOwner: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
  setCompareBrand: (v: string) => void;
  setCompareOwner: (v: string) => void;
  setCompareCalories: (v: string) => void;
  setComparePrice: (v: string) => void;
  setCompareBagWeight: (v: string) => void;
  competitorBrands: {
    brand: string;
    caloriesPerCup: string;
    bagWeightLbs: string;
    pricePerBag: string;
    owner?: string | null;
  }[];
  hasWeight: boolean;
  /** Result of the calculator's brand comparison hook. */
  compare: ReturnType<typeof useCalculatorCompare>;
  accentColor: string;
  shareUrl: string;
  buyNowUrl: string;
  fieldRepId: string;
  onPrint: () => void;
};

export function CalculatorComparePanel({
  compareBrand,
  compareOwner,
  compareCalories,
  comparePrice,
  compareBagWeight,
  setCompareBrand,
  setCompareOwner,
  setCompareCalories,
  setComparePrice,
  setCompareBagWeight,
  competitorBrands,
  hasWeight,
  compare,
  accentColor,
  shareUrl,
  buyNowUrl,
  fieldRepId,
  onPrint,
}: CalculatorComparePanelProps) {
  return (
    <CalculatorCompareSection
      state={{
        compareBrand,
        compareOwner,
        compareCalories,
        comparePrice,
        compareBagWeight,
      }}
      handlers={{
        setCompareBrand,
        setCompareOwner,
        setCompareCalories,
        setComparePrice,
        setCompareBagWeight,
      }}
      competitorBrands={competitorBrands}
      hasWeight={hasWeight}
      competitor={compare.competitor}
      ourDailyCost={compare.ourDailyCost}
      ourFoodDailyCost={compare.ourFoodDailyCost}
      savedPets={compare.petOptions}
      selectedPetIds={compare.selectedPetIds}
      onTogglePet={compare.togglePet}
      needsManualEntry={compare.needsManualEntry}
      noPetSelected={compare.noPetSelected}
      petCount={compare.petCount}
      accentColor={accentColor}
      shareUrl={shareUrl}
      buyNowUrl={buyNowUrl}
      fieldRepId={fieldRepId}
      onPrint={onPrint}
    />
  );
}
