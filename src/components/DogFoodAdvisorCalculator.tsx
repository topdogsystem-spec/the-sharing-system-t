// Dog Food Advisor Calculator — enhanced inline version.
// Renders inline (not a modal). Food + supplement always combined.
// Live daily-cost readout, 4-container results grid, inline compare section
// with 3-card comparison + benefits + share dialog, pet profiles.

import { useMemo, useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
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
  calculateDailyCost,
  calculateCompetitorCost,
  recommendSize,
  ACTIVITY_LABELS,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";
import { CalculatorCompareSection } from "@/components/CalculatorCompareSection";
import { CalculatorResultsGrid } from "@/components/CalculatorResultsGrid";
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
}: DogFoodAdvisorCalculatorProps) {
  const [weight, setWeight] = useState(initialWeight);
  const [activityLevel, setActivityLevel] = useState(initialActivityLevel);
  const [selectedSize, setSelectedSize] = useState(initialSelectedSize);
  const [showInlineCompare, setShowInlineCompare] = useState(embeddedMode);
  const [showFood, setShowFood] = useState(true);
  const [showSupplement, setShowSupplement] = useState(true);
  const [pulseSize, setPulseSize] = useState<string | null>(null);
  const [printSheet, setPrintSheet] = useState(false);
  const [tooltipDismissed, setTooltipDismissed] = useState(false);
  // After a pet is saved the calculator is cleared; the "Add More Pets" button
  // stays disabled until fresh weight/activity values are entered.
  const [awaitingNewInput, setAwaitingNewInput] = useState(false);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [compareBrand, setCompareBrand] = useState("");
  const [compareOwner, setCompareOwner] = useState("");
  const [compareCalories, setCompareCalories] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [compareBagWeight, setCompareBagWeight] = useState("");

  // Listen for "refill-calculator" events emitted by the pet dialog's Edit
  // buttons so a saved dog's weight/activity/size can be pulled back into the
  // calculator inputs for editing.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        weight: string;
        activityLevel: string;
        size: string;
        showSupplement?: boolean;
      } | null;
      if (!detail) return;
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
  // the previous dog's values don't linger for the next entry. The "Add More
  // Pets" button is disabled until new values are entered.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = () => {
      setWeight("");
      setActivityLevel("");
      setShowInlineCompare(embeddedMode);
      setShowFood(true);
      setShowSupplement(true);
      setCompareBrand("");
      setCompareOwner("");
      setCompareCalories("");
      setComparePrice("");
      setCompareBagWeight("");
      setAwaitingNewInput(true);
    };
    window.addEventListener("clear-calculator", handler);
    return () => window.removeEventListener("clear-calculator", handler);
  }, [embeddedMode]);

  // When the user edits a saved dog (refill-calculator), re-enable the button
  // since the calculator now holds that dog's values.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = () => setAwaitingNewInput(false);
    window.addEventListener("refill-calculator", handler);
    return () => window.removeEventListener("refill-calculator", handler);
  }, []);

  usePetProfiles();
  const { dogs: feedingDogs } = useFeedingList();

  const weightNum = parseFloat(weight);
  const hasWeight = !isNaN(weightNum) && weightNum > 0;

  // Read share params from URL on mount.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const [w, a, s, cb, co, cc, cp, cw, sg] = [
      p.get("w"),
      p.get("a"),
      p.get("s"),
      p.get("cb"),
      p.get("co"),
      p.get("cc"),
      p.get("cp"),
      p.get("cw"),
      p.get("sg"),
    ];
    if (w) setWeight(w);
    if (a) setActivityLevel(a);
    if (s) setSelectedSize(s);
    if (cb) setCompareBrand(cb);
    if (co) setCompareOwner(co);
    if (cc) setCompareCalories(cc);
    if (cp) setComparePrice(cp);
    if (cw) setCompareBagWeight(cw);
    if (sg)
      window.dispatchEvent(
        new CustomEvent("calculator-set-system", { detail: sg }),
      );
    if (w || a || s || cb) {
      ["w", "a", "s", "cb", "co", "cc", "cp", "cw", "sg", "p", "picks"].forEach(
        (k) => p.delete(k),
      );
      const qs = p.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${qs ? `?${qs}` : ""}`,
      );
    }
  }, []);

  // Auto-fill competitor fields on brand match.
  useEffect(() => {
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

  function saveProfileFromCalc() {
    openPetProfile({
      weight,
      activityLevel,
      size: selectedSize,
      nutritionalSystem: productName,
      systemGroup,
      productId,
      dailyCost: displayDailyCost,
      dailyCups,
      autoshipDays,
      showSupplement,
      mode: "add",
    });
  }

  function viewPetsList() {
    openPetProfile({
      mode: "view",
    });
  }

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams();
    if (weight) params.set("w", weight);
    if (activityLevel) params.set("a", activityLevel);
    if (selectedSize) params.set("s", selectedSize);
    if (systemGroup) params.set("sg", systemGroup);
    if (compareBrand) params.set("cb", compareBrand);
    if (compareOwner) params.set("co", compareOwner);
    if (compareCalories) params.set("cc", compareCalories);
    if (comparePrice) params.set("cp", comparePrice);
    if (compareBagWeight) params.set("cw", compareBagWeight);
    if (productId != null) params.set("p", String(productId));
    return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  }, [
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
  ]);

  const themeBg = isPuppyTheme ? "bg-[#00525E]" : "bg-[#25461c]";
  const accentColor = "#e86c1c";

  return (
    <div className={className}>
      <div
        className={`rounded-3xl ${themeBg} p-6 text-white sm:p-8 shadow-2xl border border-white/10 transition-colors`}
      >
        {/* Top Header Row matching mobile & desktop layouts */}
        <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:flex-nowrap sm:items-end sm:justify-between sm:gap-x-6">
          {/* Row 1 on mobile: Daily Cost (left) and Size Radios (right) side by side */}
          <div className="flex w-full items-end justify-between gap-2 sm:contents">
            {/* Daily Cost Big Display on Top Left */}
            <div className="flex flex-col items-center sm:items-center">
              <span
                className="font-heading text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight leading-none"
                style={{
                  color:
                    hasWeight && activityLevel && displayDailyCost
                      ? "#e86c1c"
                      : "rgba(255, 255, 255, 0.4)",
                }}
              >
                ${hasWeight && activityLevel ? fmt(displayDailyCost) : "0.00"}
              </span>
              <span className="mt-1 flex flex-nowrap items-center justify-center gap-x-1.5 gap-y-0.5 whitespace-nowrap text-[9px] sm:text-[11px] font-bold uppercase tracking-wider text-white/70">
                <button
                  type="button"
                  onClick={() => {
                    setShowFood((v) => {
                      const next = !v;
                      // Supplement can't exist without food — turn it off too.
                      if (!next) setShowSupplement(false);
                      return next;
                    });
                  }}
                  aria-pressed={showFood}
                  className="flex items-center gap-1 transition-colors"
                >
                  <span
                    className={`inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      showFood
                        ? "border-[#e86c1c] bg-[#e86c1c]"
                        : "border-white/40 bg-transparent"
                    }`}
                  >
                    {showFood && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <span className="hidden uppercase sm:inline">
                    Daily Cost Food
                  </span>
                  <span className="uppercase sm:hidden">Food Cost</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Supplement can only be added to food, never selected alone.
                    if (!showFood) return;
                    setShowSupplement((v) => !v);
                  }}
                  aria-pressed={showSupplement}
                  className="flex items-center gap-1 transition-colors"
                >
                  <span
                    className={`inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      showSupplement
                        ? "border-[#e86c1c] bg-[#e86c1c]"
                        : "border-white/40 bg-transparent"
                    }`}
                  >
                    {showSupplement && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <span className="uppercase">+ Supplement</span>
                </button>
              </span>
            </div>

            {/* Size Radios with Selected Orange Circle & description beneath */}
            <div className="flex flex-col items-center sm:items-center">
              <RadioGroup
                value={selectedSize}
                onValueChange={(v) => {
                  setSelectedSize(v);
                  setTooltipDismissed(true);
                }}
                className="flex items-center gap-2 sm:gap-4"
              >
                {availableSizes.map((s) => {
                  const isRec = pulseSize === s.label;
                  return (
                    <label
                      key={s.label}
                      htmlFor={`top-size-${s.label}`}
                      className={`relative flex cursor-pointer items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                        isRec ? "text-orange-300" : "text-white"
                      }`}
                    >
                      <RadioGroupItem
                        value={s.label}
                        id={`top-size-${s.label}`}
                        className={`border-white/60 text-white data-[state=checked]:border-[#e86c1c] data-[state=checked]:bg-[#e86c1c] transition-all ${
                          isRec ? "animate-pulse" : ""
                        }`}
                      />
                      <span>{s.label}</span>
                      {isRec && !tooltipDismissed && (
                        <div
                          className="animate-in fade-in slide-in-from-bottom-1 absolute bottom-full left-1/2 z-50 mb-2 w-[200px] -translate-x-1/2 rounded-lg p-2.5 text-[11px] font-medium leading-tight text-white shadow-xl"
                          style={{ backgroundColor: "#e86c1c" }}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setTooltipDismissed(true);
                            }}
                            className="absolute right-1 top-1 text-white/80 hover:text-white"
                          >
                            <X className="h-3 w-3" />
                          </button>
                          <p className="pr-3">
                            Based on your pet's weight, we recommend the{" "}
                            {s.label} system.
                          </p>
                          <span
                            className="absolute -bottom-1 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45"
                            style={{ backgroundColor: "#e86c1c" }}
                          />
                        </div>
                      )}
                    </label>
                  );
                })}
              </RadioGroup>
              <span className="mt-1 whitespace-nowrap text-[9px] sm:text-[11px] font-bold uppercase tracking-wider text-white/70">
                {showSupplement ? (
                  <>
                    {currentBagWeight || "—"}LB BAG &amp; {includesCount}CT
                    SUPPLEMENT
                  </>
                ) : (
                  <>{currentBagWeight || "—"}LB BAG</>
                )}
              </span>
            </div>
          </div>

          {/* Row 2 on mobile: Weight + Activity inline side by side, inline with everything on desktop */}
          <div className="flex w-full flex-row items-center gap-3 sm:w-auto sm:items-end sm:gap-4">
            <div className="flex flex-1 sm:w-36 items-center h-10 rounded-xl bg-black/25 px-3 py-1.5 border border-white/15 min-w-0">
              <input
                type="number"
                inputMode="decimal"
                max={200}
                value={weight}
                autoFocus
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "") {
                    setWeight("");
                    return;
                  }
                  if (!/^\d*\.?\d*$/.test(v)) return;
                  const n = parseFloat(v);
                  if (!isNaN(n) && n > 200) return;
                  setWeight(v);
                  setAwaitingNewInput(false);
                }}
                placeholder="Dog's Weight"
                className="w-full min-w-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none bg-transparent text-left text-xs sm:text-sm font-semibold text-white placeholder:text-white/50 focus:outline-hidden"
              />
              <span className="ml-1.5 shrink-0 text-xs sm:text-sm font-semibold text-white/70">
                lbs
              </span>
            </div>

            {/* Activity dropdown styled like image with border and dropdown icon */}
            <div className="flex-1 sm:w-44 min-w-0">
              <Select
                value={activityLevel}
                onValueChange={(v) => {
                  setActivityLevel(v);
                  setAwaitingNewInput(false);
                }}
              >
                <SelectTrigger className="h-10 w-full rounded-xl border border-white/20 bg-black/25 text-xs sm:text-sm font-semibold text-white truncate">
                  <SelectValue placeholder="Activity Level">
                    {activityLevel
                      ? ACTIVITY_LABELS[activityLevel]
                      : "Activity Level"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Row 2: Stats (Retail, Wholesale, Daily Cups, Autoship Days) + Buttons (Save and Add Another Pet, View Pets) */}
        <CalculatorResultsGrid
          dailyCost={hasWeight && activityLevel ? displayDailyCost : 0}
          monthlyCost={hasWeight && activityLevel ? displayDailyCost * 30 : 0}
          retailPrice={hasWeight && activityLevel ? displayRetail : 0}
          wholesalePrice={hasWeight && activityLevel ? displayWholesale : 0}
          dailyCups={hasWeight && activityLevel ? dailyCups : 0}
          autoshipDays={hasWeight && activityLevel ? autoshipDays : 0}
          onSaveProfile={
            hasWeight
              ? saveProfileFromCalc
              : () => openPetProfile({ mode: "add" })
          }
          onViewPets={viewPetsList}
          saveDisabled={hasWeight ? awaitingNewInput : false}
          petsCount={feedingDogs.length}
        />

        {/* Thin bottom bar: "Compare to Your Current Brand" */}
        <div className="border-t border-white/10 pt-3 text-center">
          <button
            type="button"
            onClick={() => setShowInlineCompare((v) => !v)}
            className="group inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold tracking-wide text-white/90 transition-all hover:text-white"
          >
            <span>Compare to Your Current Brand</span>
            <span className="text-[10px] text-white/60 transition-transform">
              {showInlineCompare ? "▲" : "▼"}
            </span>
          </button>
        </div>

        {/* Inline compare section */}
        {showInlineCompare && (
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
            competitor={competitor}
            ourDailyCost={displayDailyCost}
            accentColor={accentColor}
            shareUrl={shareUrl}
            buyNowUrl={buyNowUrl}
            fieldRepId={fieldRepId}
            onPrint={() => setPrintSheet(true)}
          />
        )}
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
