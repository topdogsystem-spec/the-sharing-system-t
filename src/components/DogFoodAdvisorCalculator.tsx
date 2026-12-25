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
import { useInitialCalculatorPlan } from "@/hooks/useInitialCalculatorPlan";
import {
  useCalculatorCompare,
  type ResolveDogSystem,
} from "@/hooks/useCalculatorCompare";
import { useCompareSession } from "@/hooks/useCompareSession";
import {
  calculateDailyCost,
  calculateCompetitorCost,
  recommendSize,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";
import { CalculatorHeaderRow } from "@/components/calculator/CalculatorHeaderRow";
import { CalculatorResultsGrid } from "@/components/CalculatorResultsGrid";
import type { CalculatorPanelKey } from "@/components/calculator/CalculatorPanelDeck";
import { CalculatorActionPanels } from "@/components/calculator/CalculatorActionPanels";
import { CalculatorComparePanel } from "@/components/calculator/CalculatorComparePanel";
import { CalculatorSystemPills } from "@/components/calculator/CalculatorSystemPills";
import { CalculatorPrintSheet } from "@/components/CalculatorPrintSheet";
import { useCalculatorPlanFlow } from "@/hooks/useCalculatorPlanFlow";
import { CalculatorPlanFlowDialogs } from "@/components/calculator/CalculatorPlanFlowDialogs";
import type { SheetData } from "@/hooks/useSheetData";
import { useCalculatorShareParams } from "@/hooks/useCalculatorShareParams";
import { buildCalculatorShareUrl } from "@/lib/calculator-share-url";
import { missingPlanPetFields, type PlanPetDraft } from "@/lib/plan-pet";
import { useCalculatorInputSync } from "@/hooks/useCalculatorInputSync";
import {
  getSystemByGroup,
  normalizeSystemGroup,
} from "@/lib/nutritional-systems";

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
  /** Sheet data, so the inline saved-pets panel can price each pet. */
  sheet?: SheetData;
  /** Index of the selected nutritional system, for the pills in the card. */
  activeSystemIndex?: number;
  /** Renders the system pills inside the calculator card when provided. */
  onSelectSystem?: (index: number) => void;
  /** Squares the top corners so the carousel above joins the card. */
  connectedTop?: boolean;
  /**
   * A plan to open with: the pet on file for the contact a shared calculator
   * was sent to. Applied once, on arrival.
   */
  initialPlan?: import("@/lib/calculator-plan-schema").CalculatorPlan | null;
  /**
   * Writes the plan somewhere other than the member's own restore code. The
   * contact manager's calculator saves to the prospect's contact instead, so
   * no code is minted and no code dialog is shown.
   */
  persistPlan?: (
    plan: import("@/lib/calculator-plan-schema").CalculatorPlan,
  ) => Promise<boolean>;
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
  sheet,
  activeSystemIndex = 0,
  onSelectSystem,
  connectedTop = false,
  initialPlan = null,
  persistPlan,
}: DogFoodAdvisorCalculatorProps) {
  const [petName, setPetName] = useState("");
  const [weight, setWeight] = useState(initialWeight);
  const [activityLevel, setActivityLevel] = useState(initialActivityLevel);
  const [selectedSize, setSelectedSize] = useState(initialSelectedSize);
  // One shared panel slot under the results. Only one of the four actions is
  // open at a time — opening another slides it in place of the current one, so
  // the panels never stack down the page.
  const [panel, setPanel] = useState<CalculatorPanelKey | null>(
    embeddedMode ? "compare" : null,
  );
  const [showFood, setShowFood] = useState(true);
  const [showSupplement, setShowSupplement] = useState(true);
  const [pulseSize, setPulseSize] = useState<string | null>(null);
  const [printSheet, setPrintSheet] = useState(false);
  const [tooltipDismissed, setTooltipDismissed] = useState(false);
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

  // Refill / clear the inputs from the saved-pet cards' window events.
  useCalculatorInputSync({
    setPetName,
    setWeight,
    setActivityLevel,
    setSelectedSize,
    setShowSupplement,
    setPetBreed,
    setPetAge,
    setPetSex,
    setSaveAttempted,
    setPanel,
    setShowFood,
    embeddedMode,
  });

  usePetProfiles();
  const { dogs: feedingDogs } = useFeedingList();
  // A shared calculator opens with the contact's plan already applied.
  useInitialCalculatorPlan(initialPlan);

  // Save / restore the whole plan with a short code. Saving a pet saves the
  // plan in the same action, and editing the comparison re-saves it silently
  // once a code exists.
  const planFlow = useCalculatorPlanFlow({
    compareBrand,
    compareOwner,
    compareCalories,
    comparePrice,
    compareBagWeight,
    persist: persistPlan,
  });

  // A contact's calculator writes its pets to that contact instead of minting a
  // restore code, so the member's own code never belongs in it.
  const contactScoped = Boolean(persistPlan);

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

  // The Save This Pet panel previews the pet exactly as the View Saved Pets
  // slide-out lists it, so these mirror that card's fields.
  const systemShortName =
    getSystemByGroup(normalizeSystemGroup(systemGroup))?.shortName ??
    productName;
  const bagDescription = showSupplement
    ? `${currentBagWeight || "—"}LB BAG & ${includesCount}CT SUPPLEMENT`
    : `${currentBagWeight || "—"}LB BAG`;

  // Purchase price reflects the food/supplement selection.
  // With supplement  → system price (food + supplement bundle): retailPrice / price.
  // Without supplement → food-only bag prices: bagPriceRetail / bagPrice.
  const displayRetail = showSupplement
    ? currentRetail
    : (currentSize?.bagPriceRetail ?? 0);
  const displayWholesale = showSupplement
    ? (currentSize?.price ?? 0)
    : (currentSize?.bagPrice ?? 0);

  // Toggles one of the four action panels. Opening a different panel swaps it
  // into the same slot; clicking the open one closes it.
  function togglePanel(key: CalculatorPanelKey) {
    setPanel((current) => (current === key ? null : key));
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
    togglePanel("pets");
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
    <CalculatorComparePanel
      compareBrand={compareBrand}
      compareOwner={compareOwner}
      compareCalories={compareCalories}
      comparePrice={comparePrice}
      compareBagWeight={compareBagWeight}
      setCompareBrand={setCompareBrandFromUser}
      setCompareOwner={setCompareOwner}
      setCompareCalories={setCompareCalories}
      setComparePrice={setComparePrice}
      setCompareBagWeight={setCompareBagWeight}
      competitorBrands={competitorBrands}
      hasWeight={hasWeight}
      compare={compare}
      accentColor={accentColor}
      shareUrl={shareUrl}
      buyNowUrl={buyNowUrl}
      fieldRepId={fieldRepId}
      onPrint={() => setPrintSheet(true)}
    />
  );

  return (
    <div className={`calc-no-zoom ${className ?? ""}`}>
      {/* `@container` makes the card the measuring stick for its own rows: the
          calculator is embedded in narrower places (the contact manager's Calc
          Stats panel) than the full-width page, so its internal layout has to
          answer to the card's width, not the browser window's. */}
      <div
        className={`${
          connectedTop
            ? "rounded-t-none rounded-b-3xl border-t-0"
            : "rounded-3xl"
        } @container ${themeBg} p-6 text-white sm:p-8 shadow-2xl border border-white/10 transition-colors`}
      >
        {/* System pills — the same white/orange buttons that used to float
            above the calculator, now inside the green card. */}
        {onSelectSystem && (
          <CalculatorSystemPills
            activeIndex={activeSystemIndex}
            onSelect={onSelectSystem}
          />
        )}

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
            togglePanel("save");
          }}
          onViewPets={viewPetsList}
          petsCount={feedingDogs.length}
          onToggleCompare={() => togglePanel("compare")}
          onRestorePlan={() => togglePanel("restore")}
          openPanel={panel}
        />

        {/* One shared slot for the four action panels. Only the selected one is
            open, and switching slides the new panel in place of the old so the
            panels never stack down the page. */}
        <CalculatorActionPanels
          active={panel}
          onClose={() => setPanel(null)}
          petName={petName}
          onPetNameChange={setPetName}
          breed={petBreed}
          onBreedChange={setPetBreed}
          age={petAge}
          onAgeChange={setPetAge}
          sex={petSex}
          onSexChange={setPetSex}
          dailyCost={displayDailyCost}
          monthlyCost={displayDailyCost * 30}
          systemName={systemShortName}
          bagDescription={bagDescription}
          dailyCups={dailyCups}
          autoshipDays={autoshipDays}
          missingFields={saveAttempted ? missingPetFields : []}
          onSave={savePetFromCalc}
          onCancelSave={() => {
            setSaveAttempted(false);
            setPanel(null);
          }}
          sheet={sheet}
          onRestore={planFlow.restore}
          comparePanel={compareSection}
          contactScoped={contactScoped}
        />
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
        saveOpen={planFlow.dialogs.saveOpen}
        onSaveOpenChange={planFlow.dialogs.onSaveOpenChange}
        code={planFlow.code}
        isUpdate={planFlow.dialogs.isUpdate}
      />
    </div>
  );
}
