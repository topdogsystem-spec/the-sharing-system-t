// Dog Food Advisor Calculator — self-contained two-step component.
// Step 1: calculator + live results. Step 2: comparison / buy page.

import { useMemo, useState, useEffect, useRef } from "react";
import {
  Calculator as CalculatorIcon,
  Info,
  ArrowRight,
  ArrowLeft,
  Check,
  PawPrint,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usePetProfiles, type PetProfile } from "@/hooks/usePetProfiles";
import {
  computeResults,
  recommendSize,
  fallbackBagWeight,
  ACTIVITY_LABELS,
  ACTIVITY_DESCRIPTIONS,
  type SizeOption,
  type SupplementContainer,
  type CalculatorResults,
} from "@/lib/calculator-math";

export type DogFoodAdvisorCalculatorProps = {
  productImage?: string;
  premiumKcalCup?: number;
  premiumBagWeightLbs?: number;
  premiumBagPrice?: number;
  premiumSystemPrice?: number;
  productName?: string;
  selectedSize?: string;
  supplementContainers?: SupplementContainer[];
  availableSizes?: SizeOption[];
  initialWeight?: string;
  initialActivityLevel?: string;
  competitorBrands?: {
    brand: string;
    caloriesPerCup: string;
    bagWeightLbs: string;
    pricePerBag: string;
  }[];
  buyNowUrl?: string;
  className?: string;
};

const KG_PER_LB = 0.453592;

export function DogFoodAdvisorCalculator({
  productImage,
  premiumKcalCup = 458,
  premiumBagWeightLbs = 8,
  premiumBagPrice = 26.25,
  premiumSystemPrice = 0,
  productName = "All Life Stage Dog Food",
  selectedSize: initialSelectedSize = "Small",
  supplementContainers = [],
  availableSizes = [],
  initialWeight = "",
  initialActivityLevel = "typical",
  competitorBrands = [],
  buyNowUrl = "#",
  className,
}: DogFoodAdvisorCalculatorProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [weight, setWeight] = useState(initialWeight);
  const [unit, setUnit] = useState<"Pounds" | "Kilograms">("Pounds");
  const [activityLevel, setActivityLevel] = useState(initialActivityLevel);
  const [includeSupplement, setIncludeSupplement] = useState<
    "food_only" | "with_supplement" | "both"
  >("both");
  const [selectedSize, setSelectedSize] = useState(initialSelectedSize);
  const [compareBrand, setCompareBrand] = useState("");
  const [compareCalories, setCompareCalories] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [compareBagWeight, setCompareBagWeight] = useState("");
  const [pulseSize, setPulseSize] = useState<string | null>(null);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { profiles } = usePetProfiles();

  const weightNum = parseFloat(weight);
  const hasWeight = !isNaN(weightNum) && weightNum > 0;
  const weightLbs = hasWeight
    ? unit === "Kilograms"
      ? weightNum / KG_PER_LB
      : weightNum
    : 0;
  const weightKg = weightLbs * KG_PER_LB;

  useEffect(() => {
    const match = competitorBrands.find(
      (b) => b.brand.toLowerCase() === compareBrand.toLowerCase(),
    );
    if (match) {
      if (match.caloriesPerCup) setCompareCalories(match.caloriesPerCup);
      if (match.pricePerBag) setComparePrice(match.pricePerBag);
      if (match.bagWeightLbs) setCompareBagWeight(match.bagWeightLbs);
    }
  }, [compareBrand, competitorBrands]);

  useEffect(() => {
    if (!hasWeight || availableSizes.length === 0) return;
    const rec = recommendSize(weightLbs);
    if (!rec) return;
    const hasRec = availableSizes.some((s) => s.label === rec);
    const finalRec = hasRec ? rec : rec === "XL" ? "Large" : null;
    if (finalRec && finalRec !== selectedSize) {
      setPulseSize(finalRec);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      pulseTimer.current = setTimeout(() => setPulseSize(null), 5000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weightLbs, hasWeight]);

  const currentSize = availableSizes.find((s) => s.label === selectedSize);
  const currentKcalCup = currentSize?.kcalCup || premiumKcalCup;
  const currentBagWeight =
    currentSize?.bagWeightLbs ||
    fallbackBagWeight(selectedSize) ||
    premiumBagWeightLbs;
  const currentBagPrice = currentSize?.bagPrice || premiumBagPrice;

  const results = useMemo<CalculatorResults | null>(
    () =>
      computeResults({
        hasWeight,
        weightKg,
        weightLbs,
        activityLevel,
        compareCalories,
        comparePrice,
        compareBagWeight,
        currentKcalCup,
        currentBagWeight,
        currentBagPrice,
        supplementContainers,
        selectedSize,
        includeSupplement,
        premiumSystemPrice,
      }),
    [
      hasWeight,
      weightKg,
      weightLbs,
      activityLevel,
      compareCalories,
      comparePrice,
      compareBagWeight,
      currentKcalCup,
      currentBagWeight,
      currentBagPrice,
      supplementContainers,
      selectedSize,
      includeSupplement,
      premiumSystemPrice,
    ],
  );

  const fmt = (n: number, d = 2) =>
    n.toLocaleString("en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });

  function fillFromProfile(p: PetProfile) {
    setWeight(p.weight);
    setUnit("Pounds");
    setActivityLevel(p.activityLevel || "typical");
    if (p.currentFood) setCompareBrand(p.currentFood);
    if (p.size) setSelectedSize(p.size);
  }

  function openPetProfile() {
    window.dispatchEvent(new CustomEvent("open-pet-profile", { detail: null }));
  }

  return (
    <div className={className}>
      <div className="overflow-hidden">
        <div
          className="flex transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${(step - 1) * 100}%)` }}
        >
          {/* STEP 1 */}
          <div className="w-full shrink-0">
            <Card className="overflow-hidden border-border/60">
              <CardHeader className="bg-primary/10">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <CalculatorIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="font-heading text-lg">
                      Free Dog Food Calculator
                    </CardTitle>
                    <p className="text-sm font-medium text-primary">
                      {productName} — {selectedSize}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Determine your pet's daily caloric needs and estimated
                      feeding costs.
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-5 p-5">
                    {profiles.length > 0 ? (
                      <div className="space-y-2">
                        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Pet Profiles
                        </Label>
                        <div className="flex flex-wrap gap-2">
                          {profiles.map((p) => (
                            <Button
                              key={p.id}
                              variant="outline"
                              size="sm"
                              onClick={() => fillFromProfile(p)}
                              className="gap-1.5"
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
                          >
                            Clear
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={openPetProfile}
                            className="gap-1.5"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Pet
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={openPetProfile}
                        className="gap-1.5"
                      >
                        <PawPrint className="h-4 w-4" /> Create Your Pet's
                        Profile
                      </Button>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="weight">Weight</Label>
                        <Input
                          id="weight"
                          type="number"
                          inputMode="decimal"
                          max={999}
                          value={weight}
                          onChange={(e) => setWeight(e.target.value)}
                          placeholder="0"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Unit</Label>
                        <Select
                          value={unit}
                          onValueChange={(v) =>
                            setUnit(v as "Pounds" | "Kilograms")
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Pounds">Pounds</SelectItem>
                            <SelectItem value="Kilograms">Kilograms</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <Label>Activity Level</Label>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className="text-muted-foreground hover:text-foreground"
                              >
                                <Info className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <ul className="space-y-1 text-xs">
                                {Object.entries(ACTIVITY_DESCRIPTIONS).map(
                                  ([k, v]) => (
                                    <li key={k}>
                                      <strong>{ACTIVITY_LABELS[k]}:</strong> {v}
                                    </li>
                                  ),
                                )}
                              </ul>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      <Select
                        value={activityLevel}
                        onValueChange={setActivityLevel}
                      >
                        <SelectTrigger>
                          <SelectValue>
                            {ACTIVITY_LABELS[activityLevel]}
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

                    <div className="space-y-2">
                      <Label>Estimate Daily Cost</Label>
                      <RadioGroup
                        value={includeSupplement}
                        onValueChange={(v) =>
                          setIncludeSupplement(v as typeof includeSupplement)
                        }
                        className="flex flex-wrap gap-4"
                      >
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="food_only" id="food_only" />
                          <Label
                            htmlFor="food_only"
                            className="cursor-pointer font-normal"
                          >
                            Food Only
                          </Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem
                            value="with_supplement"
                            id="with_supplement"
                          />
                          <Label
                            htmlFor="with_supplement"
                            className="cursor-pointer font-normal"
                          >
                            Supplement
                          </Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="both" id="both" />
                          <Label
                            htmlFor="both"
                            className="cursor-pointer font-normal"
                          >
                            Both
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>

                    <div className="space-y-3 rounded-lg border border-border/60 p-4">
                      <p className="text-sm font-semibold">
                        Compare to Your Brand (optional)
                      </p>
                      <div className="space-y-1.5">
                        <Label htmlFor="brand">Brand</Label>
                        <Input
                          id="brand"
                          list="competitor-brands"
                          value={compareBrand}
                          onChange={(e) => setCompareBrand(e.target.value)}
                          placeholder="Start typing your current brand…"
                        />
                        <datalist id="competitor-brands">
                          {competitorBrands.map((b) => (
                            <option key={b.brand} value={b.brand} />
                          ))}
                        </datalist>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1">
                            <Label htmlFor="kcal">Calories</Label>
                            <Dialog>
                              <DialogTrigger asChild>
                                <button
                                  type="button"
                                  className="text-muted-foreground hover:text-foreground"
                                >
                                  <Info className="h-3 w-3" />
                                </button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>
                                    Where to find calories per cup
                                  </DialogTitle>
                                </DialogHeader>
                                <p className="text-sm text-muted-foreground">
                                  Look for the "kcal/cup" or "calories per cup"
                                  value printed on the back or side of your dog
                                  food bag, usually in the feeding guidelines or
                                  guaranteed analysis section.
                                </p>
                              </DialogContent>
                            </Dialog>
                          </div>
                          <Input
                            id="kcal"
                            type="number"
                            value={compareCalories}
                            onChange={(e) => setCompareCalories(e.target.value)}
                            placeholder="kcal/cup"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="price">Price / Bag</Label>
                          <Input
                            id="price"
                            type="number"
                            value={comparePrice}
                            onChange={(e) => setComparePrice(e.target.value)}
                            placeholder="$"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="baglbs">Bag Weight</Label>
                          <Input
                            id="baglbs"
                            type="number"
                            value={compareBagWeight}
                            onChange={(e) =>
                              setCompareBagWeight(e.target.value)
                            }
                            placeholder="lbs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-border/60 p-5 md:border-l md:border-t-0">
                    {productImage && (
                      <img
                        src={productImage}
                        alt={productName}
                        className="h-32 w-full rounded-lg object-contain"
                        loading="lazy"
                      />
                    )}
                    {availableSizes.length > 0 && (
                      <div className="space-y-2">
                        <Label>Bag Size</Label>
                        <RadioGroup
                          value={selectedSize}
                          onValueChange={setSelectedSize}
                          className="flex flex-wrap gap-3"
                        >
                          {availableSizes.map((s) => (
                            <div
                              key={s.label}
                              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 transition ${pulseSize === s.label ? "border-primary ring-2 ring-primary/40 animate-pulse" : "border-border/60"}`}
                            >
                              <RadioGroupItem
                                value={s.label}
                                id={`size-${s.label}`}
                              />
                              <Label
                                htmlFor={`size-${s.label}`}
                                className="cursor-pointer font-normal"
                              >
                                {s.label}
                              </Label>
                            </div>
                          ))}
                        </RadioGroup>
                      </div>
                    )}
                    {!results ? (
                      <div className="flex min-h-[200px] items-center justify-center text-center text-sm text-muted-foreground">
                        Enter your dog's weight and activity level to see
                        results.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                          <ResultStat
                            label="Daily Food Servings"
                            value={`${fmt(results.dailyServings)} cups`}
                          />
                          <ResultStat
                            label="Autoship Every"
                            value={`${Math.round(results.daysBagWillLast)} days`}
                          />
                        </div>
                        {includeSupplement !== "food_only" &&
                          results.chewsPerDay > 0 &&
                          results.containerUsed && (
                            <p className="text-sm text-muted-foreground">
                              {results.chewsPerDay} chews/day ·{" "}
                              {results.containerUsed.count}-count container · $
                              {fmt(results.containerUsed.unitPrice)}
                            </p>
                          )}
                        {includeSupplement === "both" && (
                          <div className="grid grid-cols-2 gap-3">
                            <ResultStat
                              label="Food Daily"
                              value={`$${fmt(results.displayFoodDailyCost)}`}
                            />
                            <ResultStat
                              label="Supp. Daily"
                              value={`$${fmt(results.displaySuppDailyCost)}`}
                            />
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-3">
                          <ResultStat
                            label="Daily Cost"
                            value={`$${fmt(results.premiumDailyCost)}`}
                          />
                          <ResultStat
                            label={
                              includeSupplement === "both"
                                ? "Total Daily Cost"
                                : "30 Day Cost"
                            }
                            value={`$${fmt(includeSupplement === "both" ? results.premiumDailyCost : results.premiumMonthlyCost)}`}
                          />
                          <ResultStat
                            label="30 Day Cost"
                            value={`$${fmt(results.premiumMonthlyCost)}`}
                          />
                          {includeSupplement === "both" && (
                            <ResultStat
                              label="Total 30 Day Cost"
                              value={`$${fmt(results.premiumMonthlyCost)}`}
                            />
                          )}
                        </div>
                        {results.monthlyCost > 0 && (
                          <div className="rounded-lg border border-border/60 p-3">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              The Cost of Your Brand
                            </p>
                            <div className="mt-1 grid grid-cols-2 gap-2 text-sm">
                              <span>Daily: ${fmt(results.dailyCost)}</span>
                              <span>30-Day: ${fmt(results.monthlyCost)}</span>
                            </div>
                          </div>
                        )}
                        {results.premiumDailyCost > 0 && (
                          <Button
                            className="w-full gap-2"
                            onClick={() => setStep(2)}
                          >
                            Let's Compare to You!
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* STEP 2 */}
          <div className="w-full shrink-0">
            <Card className="border-border/60">
              <CardContent className="space-y-6 p-6">
                {productImage && (
                  <img
                    src={productImage}
                    alt={productName}
                    className="mx-auto h-40 rounded-lg object-contain"
                    loading="lazy"
                  />
                )}
                {results && (
                  <div className="text-center">
                    {results.monthlyCost > 0 &&
                    results.premiumMonthlyCost > results.monthlyCost ? (
                      <p className="font-heading text-xl font-bold">
                        Feed your pet {productName} for just $
                        {fmt(results.premiumMonthlyCost - results.monthlyCost)}{" "}
                        more per month
                      </p>
                    ) : results.monthlyCost > 0 ? (
                      <p className="font-heading text-xl font-bold text-primary">
                        Save $
                        {fmt(results.monthlyCost - results.premiumMonthlyCost)}{" "}
                        per month with {productName}
                      </p>
                    ) : (
                      <p className="font-heading text-xl font-bold">
                        Feed your pet {productName} for $
                        {fmt(results.premiumMonthlyCost)}/month
                      </p>
                    )}
                  </div>
                )}
                <p className="text-sm text-muted-foreground">
                  Our premium nutritional system is crafted with high-quality
                  ingredients to support your dog's health at every life stage.
                  No fillers, no artificial additives — just wholesome nutrition
                  designed for optimal wellness.
                </p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {[
                    "No artificial flavors or colors",
                    "No corn or wheat",
                    "Proprietary vitamin blend",
                    "Chicken meal protein",
                    "Antioxidant vitamins C & E",
                    "Prebiotic fiber + probiotics",
                    "Omega-3 fatty acids",
                    "Calcium & phosphorus for strong bones",
                    "Dietary fiber for digestion",
                  ].map((b) => (
                    <li key={b} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                      {b}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button asChild className="gap-2">
                    <a
                      href={buyNowUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Buy Now
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="gap-2"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Calculator
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}
