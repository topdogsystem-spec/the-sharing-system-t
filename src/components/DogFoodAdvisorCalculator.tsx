// Dog Food Advisor Calculator — enhanced inline version.
// Renders inline (not a modal). Food + supplement always combined.
// Live daily-cost readout, 4-container results grid, inline compare section
// with 3-card comparison + benefits + share dialog, pet profiles.

import { useMemo, useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Calculator as CalculatorIcon,
  Info,
  PawPrint,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { usePetProfiles, type PetProfile } from "@/hooks/usePetProfiles";
import {
  calculateDailyCost,
  calculateCompetitorCost,
  recommendSize,
  ACTIVITY_LABELS,
  ACTIVITY_DESCRIPTIONS,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";
import { CalculatorCompareSection } from "@/components/CalculatorCompareSection";
import { CalculatorResultsGrid } from "@/components/CalculatorResultsGrid";
import { CalculatorPrintSheet } from "@/components/CalculatorPrintSheet";

export type DogFoodAdvisorCalculatorProps = {
  productImage?: string;
  productName?: string;
  supplementLookupKey?: string;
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
  supplementLookupKey,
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
  initialActivityLevel = "typical",
  className,
  embeddedMode = false,
  isPuppyTheme = false,
}: DogFoodAdvisorCalculatorProps) {
  const [weight, setWeight] = useState(initialWeight);
  const [activityLevel, setActivityLevel] = useState(initialActivityLevel);
  const [selectedSize, setSelectedSize] = useState(initialSelectedSize);
  const [showInlineCompare, setShowInlineCompare] = useState(embeddedMode);
  const [pulseSize, setPulseSize] = useState<string | null>(null);
  const [printSheet, setPrintSheet] = useState(false);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [compareBrand, setCompareBrand] = useState("");
  const [compareOwner, setCompareOwner] = useState("");
  const [compareCalories, setCompareCalories] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [compareBagWeight, setCompareBagWeight] = useState("");

  const { profiles } = usePetProfiles();

  const weightNum = parseFloat(weight);
  const hasWeight = !isNaN(weightNum) && weightNum > 0;

  // Read share params from URL on mount.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const w = params.get("w");
    const a = params.get("a");
    const s = params.get("s");
    const cb = params.get("cb");
    const co = params.get("co");
    const cc = params.get("cc");
    const cp = params.get("cp");
    const cw = params.get("cw");
    if (w) setWeight(w);
    if (a) setActivityLevel(a);
    if (s) setSelectedSize(s);
    if (cb) setCompareBrand(cb);
    if (co) setCompareOwner(co);
    if (cc) setCompareCalories(cc);
    if (cp) setComparePrice(cp);
    if (cw) setCompareBagWeight(cw);
    if (w || a || s || cb) {
      params.delete("w");
      params.delete("a");
      params.delete("s");
      params.delete("cb");
      params.delete("co");
      params.delete("cc");
      params.delete("cp");
      params.delete("cw");
      params.delete("p");
      params.delete("picks");
      const qs = params.toString();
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

  // Size recommendation pulse.
  useEffect(() => {
    if (!hasWeight || availableSizes.length === 0) return;
    const rec = recommendSize(weightNum);
    if (!rec) return;
    const hasRec = availableSizes.some((s) => s.label === rec);
    const finalRec = hasRec ? rec : rec === "XL" ? "Large" : null;
    if (finalRec && finalRec !== selectedSize) {
      setPulseSize(finalRec);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      pulseTimer.current = setTimeout(() => setPulseSize(null), 5000);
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
      results?.dailyCost ?? 0,
    );
  }, [
    hasWeight,
    weight,
    activityLevel,
    compareCalories,
    comparePrice,
    compareBagWeight,
    results,
  ]);

  const dailyCups =
    results && currentKcalCup > 0 ? results.dailyCalories / currentKcalCup : 0;
  const autoshipDays = results ? Math.round(results.daysBagWillLast) : 0;

  const includesCount = selectedSize.toLowerCase().includes("small")
    ? 45
    : selectedSize.toLowerCase().includes("xl")
      ? 135
      : 90;

  function fillFromProfile(p: PetProfile) {
    setWeight(p.weight);
    setActivityLevel(p.activityLevel || "typical");
    if (p.currentFood) setCompareBrand(p.currentFood);
    if (p.size) setSelectedSize(p.size);
  }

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
      dailyCost: results?.dailyCost,
      dailyCups,
      autoshipDays,
    });
  }

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams();
    if (weight) params.set("w", weight);
    if (activityLevel) params.set("a", activityLevel);
    if (selectedSize) params.set("s", selectedSize);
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
    compareBrand,
    compareOwner,
    compareCalories,
    comparePrice,
    compareBagWeight,
    productId,
  ]);

  const themeBg = isPuppyTheme ? "bg-[#00525E]" : "bg-[#1b2e30]";
  const accentColor = isPuppyTheme ? "#7dd3c0" : "#7dd3fc";

  return (
    <div className={className}>
      <div className={`rounded-2xl ${themeBg} p-4 text-white sm:p-6`}>
        {/* Header */}
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10">
            <CalculatorIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading text-lg font-bold">
              Free Dog Food Calculator
            </h2>
            <p className="text-sm font-medium text-white/80">
              {productName} — {selectedSize}
            </p>
            <p className="mt-0.5 text-xs text-white/60">
              Determine your pet's daily caloric needs and estimated feeding
              costs.
            </p>
          </div>
        </div>

        {/* Pet profile row */}
        {!embeddedMode && (
          <div className="mb-4">
            {profiles.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-white/60">
                  Auto-fill from Pet Profile
                </span>
                {profiles.map((p) => (
                  <Button
                    key={p.id}
                    variant="outline"
                    size="sm"
                    onClick={() => fillFromProfile(p)}
                    className="gap-1.5 border-white/20 bg-white/5 text-white hover:bg-white/10"
                  >
                    <PawPrint className="h-3.5 w-3.5" />
                    {p.petName}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setWeight("");
                    setCompareBrand("");
                    setCompareCalories("");
                    setComparePrice("");
                    setCompareBagWeight("");
                  }}
                  className="text-white/70 hover:text-white"
                >
                  Clear
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openPetProfile(null)}
                  className="gap-1.5 text-white/70 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Pet
                </Button>
                {hasWeight && (
                  <Button
                    onClick={saveProfileFromCalc}
                    size="sm"
                    className="gap-1.5"
                    style={{ backgroundColor: "#e86c1c" }}
                  >
                    <PawPrint className="h-3.5 w-3.5" /> Save Profile
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openPetProfile(null)}
                  className="gap-1.5 border-white/20 bg-white/5 text-white hover:bg-white/10"
                >
                  <PawPrint className="h-4 w-4" /> Create Your Pet's Profile
                </Button>
                {hasWeight && (
                  <Button
                    onClick={saveProfileFromCalc}
                    size="sm"
                    className="gap-1.5"
                    style={{ backgroundColor: "#e86c1c" }}
                  >
                    <PawPrint className="h-3.5 w-3.5" /> Save Profile
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Inputs: size radios + weight + activity all inline */}
        <div className="flex flex-wrap items-start justify-center gap-12 pb-7">
          {/* Size radios — includes text floats below without affecting alignment */}
          <div className="relative min-w-0 space-y-2">
            <div className="flex h-5 items-center">
              <Label className="text-white/80">Select Size</Label>
            </div>
            <RadioGroup
              value={selectedSize}
              onValueChange={setSelectedSize}
              className="flex h-9 flex-nowrap items-center gap-2"
            >
              {availableSizes.map((s) => (
                <div
                  key={s.label}
                  className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 transition-all duration-300 ${
                    pulseSize === s.label
                      ? "animate-glow-pulse border-orange-400 bg-orange-500/20"
                      : "border-white/20"
                  }`}
                >
                  <RadioGroupItem
                    value={s.label}
                    id={`size-${s.label}`}
                    className="border-white/50 text-white transition-all duration-300 data-[state=checked]:border-primary data-[state=checked]:bg-primary"
                  />
                  <Label
                    htmlFor={`size-${s.label}`}
                    className={`cursor-pointer font-normal transition-colors ${
                      pulseSize === s.label ? "text-orange-300" : "text-white"
                    }`}
                  >
                    {s.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
            <p className="absolute left-0 right-0 top-full pt-1 text-center text-xs whitespace-nowrap text-white/60">
              Includes {currentBagWeight || "—"}lb bag &amp; {includesCount} ct
              Companion Supplement
            </p>
          </div>

          <div className="w-28 space-y-2">
            <div className="flex h-5 items-center">
              <Label htmlFor="weight" className="text-white/80">
                Dog's Weight
              </Label>
            </div>
            <Input
              id="weight"
              type="number"
              inputMode="decimal"
              max={999}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="e.g. 50"
              className="h-9 w-full border-white/20 bg-white/10 text-white placeholder:text-white/40"
            />
          </div>

          <div className="w-44 space-y-2">
            <div className="flex h-5 items-center gap-1.5">
              <Label className="text-white/80">Activity Level</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="flex h-5 items-center text-white/50 hover:text-white"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <ul className="space-y-1 text-xs">
                      {Object.entries(ACTIVITY_DESCRIPTIONS).map(([k, v]) => (
                        <li key={k}>
                          <strong>{ACTIVITY_LABELS[k]}:</strong> {v}
                        </li>
                      ))}
                    </ul>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Select value={activityLevel} onValueChange={setActivityLevel}>
              <SelectTrigger className="h-9 w-full border-white/20 bg-white/10 text-white">
                <SelectValue>{ACTIVITY_LABELS[activityLevel]}</SelectValue>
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

        {/* Bottom row: Daily Cost + results — always visible, zeros until weight entered */}
        <CalculatorResultsGrid
          dailyCost={hasWeight && activityLevel ? (results?.dailyCost ?? 0) : 0}
          monthlyCost={
            hasWeight && activityLevel ? (results?.totalMonthlyCost ?? 0) : 0
          }
          retailPrice={hasWeight && activityLevel ? currentRetail : 0}
          wholesalePrice={
            hasWeight && activityLevel ? (currentSize?.price ?? 0) : 0
          }
          dailyCups={hasWeight && activityLevel ? dailyCups : 0}
          autoshipDays={hasWeight && activityLevel ? autoshipDays : 0}
        />

        {/* Compare button */}
        {hasWeight && !embeddedMode && (
          <div className="mt-4">
            <Button
              onClick={() => setShowInlineCompare((v) => !v)}
              className="h-10 gap-2 rounded-xl border-none bg-[#f0ebe3] px-6 font-semibold text-black shadow-xs transition-all duration-300 hover:scale-105 hover:bg-[#f0ebe3]/90 active:scale-95"
            >
              <CalculatorIcon className="h-5 w-5" />
              Compare to Your Dog Food
            </Button>
          </div>
        )}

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
            ourDailyCost={results?.dailyCost ?? 0}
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
            wholesalePrice={currentSize?.price ?? 0}
            retailPrice={currentRetail}
            bagWeight={currentBagWeight}
            includesCount={includesCount}
            autoshipDays={autoshipDays}
            compareBrand={compareBrand}
            compareOwner={compareOwner}
            comparePrice={comparePrice}
            compareLbs={compareBagWeight}
            ourDailyCost={results?.dailyCost ?? 0}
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
