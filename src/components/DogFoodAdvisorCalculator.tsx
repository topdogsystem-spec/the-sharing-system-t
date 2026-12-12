// Dog Food Advisor Calculator — enhanced inline version.
// Renders inline (not a modal). Food + supplement always combined.
// Live daily-cost readout, 4-container results grid, and the
// "Compare to Your Current Brand" section (which can expand into a
// full-width portal slot below the carousel + calculator on desktop).
// Layout uses the mobile-style arrangement at all widths so it stacks
// cleanly beside the system carousel on the side-by-side desktop layout.
//
// The food-system tabs are passed in as `systemTabs` and render at the top of
// the calculator card, so choosing a food is part of the calculator itself.

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePetProfiles } from "@/hooks/usePetProfiles";
import { useFeedingList } from "@/hooks/useFeedingList";
import {
  useCalculatorCompare,
  type ResolveDogSystem,
} from "@/hooks/useCalculatorCompare";
import { useCompareSession } from "@/hooks/useCompareSession";
import {
  useCalculatorShareParams,
  useCalculatorShareUrl,
} from "@/hooks/useCalculatorShareParams";
import { useCalculatorCompetitor } from "@/hooks/useCalculatorCompetitor";
import { useCalculatorResults } from "@/hooks/useCalculatorResults";
import { useSizeRecommendation } from "@/hooks/useSizeRecommendation";
import { useCalculatorPetEntry } from "@/hooks/useCalculatorPetEntry";
import {
  ACTIVITY_LABELS,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";
import { CalculatorHeaderRow } from "@/components/calculator/CalculatorHeaderRow";
import { CalculatorCompareBar } from "@/components/calculator/CalculatorCompareBar";
import { CalculatorCompareSection } from "@/components/CalculatorCompareSection";
import { CalculatorResultsGrid } from "@/components/CalculatorResultsGrid";
import { CalculatorAddPetPanel } from "@/components/calculator/CalculatorAddPetPanel";
import { CalculatorPrintSheet } from "@/components/CalculatorPrintSheet";

export type DogFoodAdvisorCalculatorProps = {
  productImage?: string;
  productName?: string;
  systemGroup?: string;
  availableSizes?: SizeOption[];
  supplementContainers?: SupplementContainer[];
  premiumKcalCup?: number;
  premiumBagWeightLbs?: number;
  premiumBagPrice?: number;
  premiumSystemPrice?: number;
  selectedSize?: string;
  fieldRepId?: string;
  productId?: number;
  competitorBrands?: {
    brand: string;
    caloriesPerCup: string;
    bagWeightLbs: string;
    pricePerBag: string;
    owner?: string | null;
  }[];
  buyNowUrl?: string;
  initialWeight?: string;
  initialActivityLevel?: string;
  className?: string;
  embeddedMode?: boolean;
  isPuppyTheme?: boolean;
  /** Resolves a saved pet's own nutritional system data for the comparison. */
  resolveSystem?: ResolveDogSystem;
  /** Food-system tabs rendered at the top of the calculator card. */
  systemTabs?: ReactNode;
};

export function DogFoodAdvisorCalculator({
  productImage,
  productName = "All Life Stage Dog Food",
  systemGroup,
  availableSizes = [],
  supplementContainers = [],
  premiumKcalCup = 458,
  premiumBagWeightLbs = 8,
  premiumBagPrice = 26.25,
  premiumSystemPrice = 0,
  selectedSize: initialSelectedSize = "Small",
  fieldRepId = "REPLACE_WITH_REP_ID",
  productId,
  competitorBrands = [],
  buyNowUrl = "#",
  initialWeight = "",
  initialActivityLevel = "",
  className,
  embeddedMode = false,
  isPuppyTheme = false,
  resolveSystem,
  systemTabs,
}: DogFoodAdvisorCalculatorProps) {
  const [petName, setPetName] = useState("");
  const [weight, setWeight] = useState(initialWeight);
  const [activityLevel, setActivityLevel] = useState(initialActivityLevel);
  const [selectedSize, setSelectedSize] = useState(initialSelectedSize);
  const [showInlineCompare, setShowInlineCompare] = useState(embeddedMode);
  const [showFood, setShowFood] = useState(true);
  const [showSupplement, setShowSupplement] = useState(true);
  const [printSheet, setPrintSheet] = useState(false);
  // Inline "add a pet" expansion opened by the Save & Add More Pet's button.
  const [showAddPet, setShowAddPet] = useState(false);
  const [petBreed, setPetBreed] = useState("");
  const [petAge, setPetAge] = useState("");
  const [petSex, setPetSex] = useState<"Male" | "Female">("Male");

  // Current-brand details are kept for the browser session so switching
  // systems, saving pets, or reloading doesn't force the member to retype them.
  const {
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
  } = useCompareSession();

  // True once the member types/picks a brand themselves. The brand list only
  // auto-fills the price/calories/bag weight on a real edit — never on a
  // restored brand (refresh or shared link), so their saved values survive.
  const brandEditedRef = useRef(false);
  const setCompareBrandFromUser = useCallback(
    (v: string) => {
      brandEditedRef.current = true;
      setCompareBrand(v);
    },
    [setCompareBrand],
  );

  // Share params (?w=&a=&s=&cb=...) are applied once on mount.
  useCalculatorShareParams({
    setWeight,
    setActivityLevel,
    setSelectedSize,
    setCompareBrand,
    setCompareOwner,
    setCompareCalories,
    setComparePrice,
    setCompareBagWeight,
  });

  // Auto-fill competitor fields on brand match — only when the member edits the
  // brand themselves. A restored brand (refresh, shared link) keeps the values
  // that were saved with it instead of being overwritten by the brand list.
  useEffect(() => {
    if (!brandEditedRef.current) return;
    const match = competitorBrands.find(
      (b) => b.brand.toLowerCase() === compareBrand.toLowerCase(),
    );
    if (match) {
      if (match.caloriesPerCup) setCompareCalories(match.caloriesPerCup);
      if (match.pricePerBag) setComparePrice(match.pricePerBag);
      if (match.bagWeightLbs) setCompareBagWeight(match.bagWeightLbs);
      if (match.owner) setCompareOwner(match.owner);
    }
  }, [compareBrand, competitorBrands]);

  usePetProfiles();
  const { dogs: feedingDogs, addDog } = useFeedingList();

  const weightNum = parseFloat(weight);
  const hasWeight = !isNaN(weightNum) && weightNum > 0;

  const { pulseSize, tooltipDismissed, dismissTooltip, handleSizeChange } =
    useSizeRecommendation({
      weightNum,
      hasWeight,
      availableSizes,
      selectedSize,
      onSelectSize: setSelectedSize,
    });

  const {
    results,
    displayDailyCost,
    dailyCups,
    autoshipDays,
    includesCount,
    currentBagWeight,
    displayRetail,
    displayWholesale,
  } = useCalculatorResults({
    weight,
    activityLevel,
    selectedSize,
    availableSizes,
    supplementContainers,
    premiumKcalCup,
    premiumBagWeightLbs,
    premiumBagPrice,
    premiumSystemPrice,
    productId,
    showFood,
    showSupplement,
  });

  // The comparison always shows both of our figures (food, and food +
  // supplement), so it uses the food + supplement total even when the member
  // has chosen food-only for this pet.
  const manualTotalDaily = results ? results.dailyCost : 0;

  const { competitor, competitorForCompare } = useCalculatorCompetitor({
    hasWeight,
    weight,
    activityLevel,
    compareCalories,
    comparePrice,
    compareBagWeight,
    displayDailyCost,
    manualTotalDaily,
  });

  // Brand comparison across the saved pets the member has selected (falls back
  // to the single manual entry when nothing is saved).
  const compare = useCalculatorCompare({
    savedPets: feedingDogs,
    availableSizes,
    supplementContainers,
    premiumKcalCup,
    premiumBagWeightLbs,
    premiumBagPrice,
    premiumSystemPrice,
    productId,
    selectedSize,
    compareCalories,
    comparePrice,
    compareBagWeight,
    manualResults: results,
    manualDailyCost: manualTotalDaily,
    manualCompetitor: competitorForCompare,
    hasManualEntry: Boolean(hasWeight && activityLevel),
    resolveSystem,
  });

  const { savePetFromCalc } = useCalculatorPetEntry({
    embeddedMode,
    inputs: {
      setPetName,
      setWeight,
      setActivityLevel,
      setSelectedSize,
      setPetBreed,
      setPetAge,
      setPetSex,
      setShowFood,
      setShowSupplement,
      setShowInlineCompare,
    },
    pet: {
      petName,
      petBreed,
      petAge,
      petSex,
      weight,
      hasWeight,
      activityLevel,
      selectedSize,
      systemGroup,
      productId,
      showSupplement,
    },
    addDog,
    setShowAddPet,
  });

  const shareUrl = useCalculatorShareUrl({
    weight,
    activityLevel,
    selectedSize,
    systemGroup,
    compareBrand,
    compareOwner,
    compareCalories,
    comparePrice,
    compareBagWeight,
    productId,
  });

  const themeBg = isPuppyTheme ? "bg-[#00525E]" : "bg-[#25461c]";
  const accentColor = "#e86c1c";

  function openPetProfile(detail: unknown) {
    window.dispatchEvent(
      new CustomEvent("open-pet-profile", { detail: detail ?? null }),
    );
  }

  function viewPetsList() {
    openPetProfile({ mode: "view" });
  }

  const compareSection = (
    <CalculatorCompareSection
      state={{
        compareBrand,
        compareOwner,
        compareCalories,
        comparePrice,
        compareBagWeight,
      }}
      handlers={{
        setCompareBrand: setCompareBrandFromUser,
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
      onPrint={() => setPrintSheet(true)}
    />
  );

  return (
    <div className={`calc-no-zoom ${className ?? ""}`}>
      <div
        className={`rounded-3xl ${themeBg} p-6 text-white sm:p-8 shadow-2xl border border-white/10 transition-colors`}
      >
        {/* Food-system tabs (part of the calculator card) */}
        {systemTabs}

        {/* Header row with instructions, inputs, and bag size options */}
        <CalculatorHeaderRow
          petName={petName}
          onPetNameChange={setPetName}
          weight={weight}
          onWeightChange={setWeight}
          activityLevel={activityLevel}
          onActivityChange={setActivityLevel}
          selectedSize={selectedSize}
          onSizeChange={handleSizeChange}
          availableSizes={availableSizes}
          currentBagWeight={currentBagWeight}
          includesCount={includesCount}
          pulseSize={pulseSize}
          tooltipDismissed={tooltipDismissed}
          onDismissTooltip={dismissTooltip}
        />

        {/* Stats grid + Food & Supp (Daily + Monthly) + Action Buttons */}
        <CalculatorResultsGrid
          retailPrice={hasWeight && activityLevel ? displayRetail : 0}
          wholesalePrice={hasWeight && activityLevel ? displayWholesale : 0}
          dailyCups={hasWeight && activityLevel ? dailyCups : 0}
          autoshipDays={hasWeight && activityLevel ? autoshipDays : 0}
          foodDailyCost={
            hasWeight && activityLevel && results ? results.foodDailyCost : 0
          }
          foodMonthlyCost={
            hasWeight && activityLevel && results ? results.foodMonthlyCost : 0
          }
          totalDailyCost={
            hasWeight && activityLevel && results ? results.totalDailyCost : 0
          }
          totalMonthlyCost={
            hasWeight && activityLevel && results ? results.totalMonthlyCost : 0
          }
          includeSupplement={showSupplement}
          onIncludeSupplementChange={setShowSupplement}
          active={Boolean(hasWeight && activityLevel)}
          onSaveProfile={() => setShowAddPet((v) => !v)}
          onViewPets={viewPetsList}
          petsCount={feedingDogs.length}
          compareOpen={showInlineCompare}
          onToggleCompare={() => setShowInlineCompare((v) => !v)}
        />

        {/* Inline add-pet expansion (Save & Add More Pet's).
            Kept mounted and animated with a 0fr → 1fr grid-row transition so
            the calculator smoothly grows open and collapses shut on save. */}
        <div
          className={`grid transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            showAddPet
              ? "mt-5 grid-rows-[1fr] opacity-100"
              : "mt-0 grid-rows-[0fr] opacity-0"
          }`}
          aria-hidden={!showAddPet}
          inert={!showAddPet}
        >
          <div className="min-h-0 overflow-hidden">
            <CalculatorAddPetPanel
              petName={petName}
              onPetNameChange={setPetName}
              breed={petBreed}
              onBreedChange={setPetBreed}
              age={petAge}
              onAgeChange={setPetAge}
              sex={petSex}
              onSexChange={setPetSex}
              weight={weight}
              activityLabel={
                activityLevel ? (ACTIVITY_LABELS[activityLevel] ?? "") : ""
              }
              sizeLabel={selectedSize}
              includeSupplement={showSupplement}
              onSave={savePetFromCalc}
              onCancel={() => setShowAddPet(false)}
            />
          </div>
        </div>

        {/* Expanded compare section (rendered inline or portaled to slot) */}
        <CalculatorCompareBar
          open={showInlineCompare}
          onToggle={() => setShowInlineCompare((v) => !v)}
        >
          {compareSection}
        </CalculatorCompareBar>
      </div>

      {printSheet &&
        typeof document !== "undefined" &&
        createPortal(
          <CalculatorPrintSheet
            productName={productName}
            productImage={productImage}
            selectedSize={selectedSize}
            wholesalePrice={displayWholesale}
            retailPrice={displayRetail}
            bagWeight={currentBagWeight}
            includesCount={includesCount}
            autoshipDays={autoshipDays}
            compareBrand={compareBrand}
            compareOwner={compareOwner}
            comparePrice={comparePrice}
            compareLbs={compareBagWeight}
            ourDailyCost={displayDailyCost}
            savingsDaily={competitor.savingsDaily}
            weight={weight}
            activityLevel={activityLevel}
            dailyCups={dailyCups}
            shareUrl={shareUrl}
            onClose={() => setPrintSheet(false)}
          />,
          document.body,
        )}
    </div>
  );
}
