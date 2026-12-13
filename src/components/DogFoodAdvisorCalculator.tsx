// Dog Food Advisor Calculator — enhanced inline version.
// Renders inline (not a modal). Food + supplement always combined.
// Live daily-cost readout, 4-container results grid, and the
// "Compare to Your Current Brand" section (which can expand into a
// full-width portal slot below the carousel + calculator on desktop).
// Layout uses the mobile-style arrangement at all widths so it stacks
// cleanly beside the system carousel on the side-by-side desktop layout.

import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { usePetProfiles } from "@/hooks/usePetProfiles";
import { useFeedingList } from "@/hooks/useFeedingList";
import {
  useCalculatorCompare,
  type ResolveDogSystem,
} from "@/hooks/useCalculatorCompare";
import { useCompareSession } from "@/hooks/useCompareSession";
import {
  calculateDailyCost,
  calculateCompetitorCost,
  recommendSize,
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
import { useCalculatorPlanFlow } from "@/hooks/useCalculatorPlanFlow";
import { CalculatorPlanFlowDialogs } from "@/components/calculator/CalculatorPlanFlowDialogs";
import { useCalculatorShareParams } from "@/hooks/useCalculatorShareParams";
import { buildCalculatorShareUrl } from "@/lib/calculator-share-url";
import { missingPlanPetFields, type PlanPetDraft } from "@/lib/plan-pet";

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
};

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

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
}: DogFoodAdvisorCalculatorProps) {
  const [petName, setPetName] = useState("");
  const [weight, setWeight] = useState(initialWeight);
  const [activityLevel, setActivityLevel] = useState(initialActivityLevel);
  const [selectedSize, setSelectedSize] = useState(initialSelectedSize);
  const [showInlineCompare, setShowInlineCompare] = useState(embeddedMode);
  const [showFood, setShowFood] = useState(true);
  const [showSupplement, setShowSupplement] = useState(true);
  const [pulseSize, setPulseSize] = useState<string | null>(null);
  const [printSheet, setPrintSheet] = useState(false);
  const [tooltipDismissed, setTooltipDismissed] = useState(false);
  // Inline "add a pet" expansion opened by the Save & Add More Pet's button.
  const [showAddPet, setShowAddPet] = useState(false);
  const [petBreed, setPetBreed] = useState("");
  const [petAge, setPetAge] = useState("");
  // No default — every field in the Save This Pet panel is mandatory, so the
  // member has to pick a sex before the pet can be saved.
  const [petSex, setPetSex] = useState<"" | "Male" | "Female">("");
  // Set once a save is attempted so the panel can outline the empty fields.
  const [saveAttempted, setSaveAttempted] = useState(false);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Listen for "refill-calculator" events emitted by the pet dialog's Edit
  // buttons so a saved dog's weight/activity/size can be pulled back into the
  // calculator inputs for editing.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        petName?: string;
        name?: string;
        weight: string;
        activityLevel: string;
        size: string;
        showSupplement?: boolean;
      } | null;
      if (!detail) return;
      if (typeof detail.petName === "string") setPetName(detail.petName);
      else if (typeof detail.name === "string") setPetName(detail.name);
      if (typeof detail.weight === "string") setWeight(detail.weight);
      if (typeof detail.activityLevel === "string")
        setActivityLevel(detail.activityLevel);
      if (typeof detail.size === "string") setSelectedSize(detail.size);
      if (typeof detail.showSupplement === "boolean")
        setShowSupplement(detail.showSupplement);
    };
    window.addEventListener("refill-calculator", handler);
    return () => window.removeEventListener("refill-calculator", handler);
  }, []);

  // Clear the calculator inputs after a pet is saved from the slide-out so
  // the previous dog's values don't linger for the next entry.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = () => {
      setPetName("");
      setWeight("");
      setActivityLevel("");
      setPetBreed("");
      setPetAge("");
      setPetSex("");
      setSaveAttempted(false);
      setShowInlineCompare(embeddedMode);
      setShowFood(true);
      setShowSupplement(true);
      setShowAddPet(false);
      // Current-brand details are intentionally left alone here: they persist
      // for the session, so saving a pet doesn't wipe them.
    };
    window.addEventListener("clear-calculator", handler);
    return () => window.removeEventListener("clear-calculator", handler);
  }, [embeddedMode]);

  usePetProfiles();
  const { dogs: feedingDogs } = useFeedingList();

  // Save / restore the whole plan with a short code. Saving a pet saves the
  // plan in the same action, and editing the comparison re-saves it silently
  // once a code exists.
  const planFlow = useCalculatorPlanFlow({
    compareBrand,
    compareCalories,
    comparePrice,
    compareBagWeight,
  });

  const weightNum = parseFloat(weight);
  const hasWeight = !isNaN(weightNum) && weightNum > 0;

  // Read share params from URL on mount.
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

  // Size recommendation pulse. Always recompute on weight change so a stale
  // recommendation from a previous weight is cleared when the new weight's
  // recommended size already matches the selection.
  useEffect(() => {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    if (!hasWeight || availableSizes.length === 0) {
      setPulseSize(null);
      return;
    }
    const rec = recommendSize(weightNum);
    if (!rec) {
      setPulseSize(null);
      return;
    }
    const hasRec = availableSizes.some((s) => s.label === rec);
    const finalRec = hasRec ? rec : rec === "XL" ? "Large" : null;
    if (finalRec && finalRec !== selectedSize) {
      setPulseSize(finalRec);
      setTooltipDismissed(false);
      pulseTimer.current = setTimeout(() => setPulseSize(null), 5000);
    } else {
      setPulseSize(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weightNum, hasWeight]);

  const currentSize = availableSizes.find((s) => s.label === selectedSize);
  const currentKcalCup = currentSize?.kcalCup || premiumKcalCup;
  const currentBagWeight = currentSize?.bagWeightLbs || premiumBagWeightLbs;
  const currentBagPrice = currentSize?.bagPrice || premiumBagPrice;
  const currentRetail = currentSize?.retailPrice ?? 0;

  const results = useMemo<ReturnType<typeof calculateDailyCost>>(
    () =>
      calculateDailyCost(
        weight,
        activityLevel,
        currentKcalCup,
        currentBagWeight,
        currentBagPrice,
        premiumSystemPrice,
        selectedSize,
        supplementContainers,
        productId,
      ),
    [
      weight,
      activityLevel,
      currentKcalCup,
      currentBagWeight,
      currentBagPrice,
      premiumSystemPrice,
      selectedSize,
      supplementContainers,
      productId,
    ],
  );

  // Display cost reflects the user's food/supplement selection.
  // Both on  → food + supplement (default).
  // Food only → food cost.
  // Supp only → supplement cost.
  // Both off  → 0.
  const displayDailyCost = (() => {
    if (!results) return 0;
    if (showFood && showSupplement) return results.dailyCost;
    if (showFood) return results.foodDailyCost;
    if (showSupplement) return results.suppDailyCost;
    return 0;
  })();

  const competitor = useMemo(() => {
    if (!hasWeight) {
      return {
        dailyCost: null,
        monthlyCost: null,
        savingsDaily: null,
        savingsMonthly: null,
      } as ReturnType<typeof calculateCompetitorCost>;
    }
    return calculateCompetitorCost(
      weight,
      activityLevel,
      parseFloat(compareCalories) || 0,
      parseFloat(comparePrice) || 0,
      parseFloat(compareBagWeight) || 0,
      displayDailyCost,
    );
  }, [
    hasWeight,
    weight,
    activityLevel,
    compareCalories,
    comparePrice,
    compareBagWeight,
    displayDailyCost,
  ]);

  // The comparison always shows both of our figures (food, and food +
  // supplement), so it uses the food + supplement total even when the member
  // has chosen food-only for this pet.
  const manualTotalDaily = results ? results.dailyCost : 0;
  const competitorForCompare = useMemo(() => {
    if (!hasWeight) {
      return {
        dailyCost: null,
        monthlyCost: null,
        savingsDaily: null,
        savingsMonthly: null,
      } as ReturnType<typeof calculateCompetitorCost>;
    }
    return calculateCompetitorCost(
      weight,
      activityLevel,
      parseFloat(compareCalories) || 0,
      parseFloat(comparePrice) || 0,
      parseFloat(compareBagWeight) || 0,
      manualTotalDaily,
    );
  }, [
    hasWeight,
    weight,
    activityLevel,
    compareCalories,
    comparePrice,
    compareBagWeight,
    manualTotalDaily,
  ]);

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

  const dailyCups =
    results && currentKcalCup > 0 ? results.dailyCalories / currentKcalCup : 0;
  const autoshipDays = results ? Math.round(results.daysBagWillLast) : 0;

  const includesCount = selectedSize.toLowerCase().includes("small")
    ? 45
    : selectedSize.toLowerCase().includes("xl")
      ? 135
      : 90;

  // The supplement container matching the selected size, used to adjust the
  // displayed purchase price when the supplement is toggled off.
  const supplementContainer = (() => {
    if (!supplementContainers.length) return null;
    const targetCount = selectedSize.toLowerCase().includes("small") ? 45 : 90;
    return (
      supplementContainers.find((c) => c.count === targetCount) ??
      supplementContainers.reduce((prev, curr) =>
        Math.abs(curr.count - targetCount) < Math.abs(prev.count - targetCount)
          ? curr
          : prev,
      )
    );
  })();

  // Purchase price reflects the food/supplement selection.
  // With supplement  → system price (food + supplement bundle): retailPrice / price.
  // Without supplement → food-only bag prices: bagPriceRetail / bagPrice.
  const displayRetail = showSupplement
    ? currentRetail
    : (currentSize?.bagPriceRetail ?? 0);
  const displayWholesale = showSupplement
    ? (currentSize?.price ?? 0)
    : (currentSize?.bagPrice ?? 0);

  function openPetProfile(detail: unknown) {
    window.dispatchEvent(
      new CustomEvent("open-pet-profile", { detail: detail ?? null }),
    );
  }

  // The size the calculator would pick for the current weight, limited to the
  // sizes this system actually offers (XL falls back to Large when absent).
  function recommendedSizeForWeight(): string | null {
    if (!hasWeight || availableSizes.length === 0) return null;
    const rec = recommendSize(weightNum);
    if (!rec) return null;
    const hasRec = availableSizes.some((s) => s.label === rec);
    const finalRec = hasRec ? rec : rec === "XL" ? "Large" : null;
    if (!finalRec) return null;
    return availableSizes.some((s) => s.label === finalRec) ? finalRec : null;
  }

  // Manual size change. When the member overrides the recommended size, the
  // same orange recommendation popup that appears on weight entry is shown
  // above the suggested size (no separate toast).
  function handleSizeChange(next: string) {
    setSelectedSize(next);
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    const rec = recommendedSizeForWeight();
    if (!rec || rec === next) {
      setPulseSize(null);
      return;
    }
    setPulseSize(rec);
    setTooltipDismissed(false);
    pulseTimer.current = setTimeout(() => setPulseSize(null), 8000);
  }

  // Save the pet in the calculator, then save the whole plan with it — one
  // action, one code popup. The panel collapses and the calculator clears
  // through the "clear-calculator" event.
  // Every field in the Save This Pet panel is mandatory. The draft is built
  // here so the panel can outline whatever is still empty after a save attempt.
  const petDraft: PlanPetDraft = {
    petName,
    breed: petBreed,
    age: petAge,
    sex: petSex,
    weight,
    activityLevel,
    size: selectedSize,
    systemGroup,
    productId,
    showSupplement,
  };
  const missingPetFields = missingPlanPetFields(petDraft);

  async function savePetFromCalc() {
    setSaveAttempted(true);
    const saved = await planFlow.savePet(petDraft);
    if (saved) setSaveAttempted(false);
  }

  function viewPetsList() {
    openPetProfile({ mode: "view" });
  }

  const shareUrl = useMemo(
    () =>
      buildCalculatorShareUrl({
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
      }),
    [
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
    ],
  );

  const themeBg = isPuppyTheme ? "bg-[#00525E]" : "bg-[#25461c]";
  const accentColor = "#e86c1c";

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
          onDismissTooltip={() => setTooltipDismissed(true)}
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
          onSaveProfile={() => {
            setSaveAttempted(false);
            setShowAddPet((v) => !v);
          }}
          onViewPets={viewPetsList}
          petsCount={feedingDogs.length}
          compareOpen={showInlineCompare}
          onToggleCompare={() => setShowInlineCompare((v) => !v)}
          onRestorePlan={planFlow.openRestore}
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
              missingFields={saveAttempted ? missingPetFields : []}
              onSave={savePetFromCalc}
              onCancel={() => {
                setSaveAttempted(false);
                setShowAddPet(false);
              }}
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

      <CalculatorPlanFlowDialogs
        code={planFlow.code}
        onRestore={planFlow.restore}
        {...planFlow.dialogs}
      />
    </div>
  );
}
