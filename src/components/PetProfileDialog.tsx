// "Add Another Pet" slide-over for the multi-dog feeding calculator.
// Listens for the `open-pet-profile` window event, which carries the
// calculator's current state (weight, activityLevel, size, systemGroup) as
// `event.detail`. The slide-over shows the list of saved dogs with each dog's
// individual daily + monthly feeding cost and a combined total. Each dog can
// be on a different nutritional system — the calculator snapshot captures
// the currently-selected carousel system so one dog can be on one food and
// another dog on another. Each saved dog has an Edit button that pulls its
// values back into the calculator via a `refill-calculator` event. After all
// dogs are entered, a combined-bag optimization offer is shown that
// recommends a larger bag to feed all dogs more economically.

import { useEffect, useState, useMemo, useCallback } from "react";
import { toast } from "sonner";
import { Plus, Dog, PackageCheck } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useFeedingList, type FeedingDog } from "@/hooks/useFeedingList";
import { calculateDailyCost, recommendSize } from "@/lib/calculator-math";
import type { SheetData } from "@/hooks/useSheetData";
import { PetFeedingDogCard } from "@/components/PetFeedingDogCard";
import { DOG_BREEDS } from "@/lib/dog-breeds";
import {
  getSystemByGroup,
  normalizeSystemGroup,
} from "@/lib/nutritional-systems";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

type CalcSnapshot = {
  weight: string;
  activityLevel: string;
  size: string;
  systemGroup?: string;
  productId?: number;
  dailyCost?: number;
  showSupplement?: boolean;
};

const EMPTY: Omit<FeedingDog, "id"> = {
  petName: "",
  breed: "",
  age: "",
  sex: "Male",
  weight: "",
  activityLevel: "",
  size: "",
  systemGroup: "all_life_stage",
  showSupplement: true,
};

export type PetProfileDialogProps = {
  sheet: SheetData;
};

export function PetProfileDialog({ sheet }: PetProfileDialogProps) {
  const resolveSizes = sheet.getSizes;
  const resolveSupplements = sheet.getSupplementContainers;
  const resolveSystemPrice = useCallback(
    (group: string) => {
      const p = sheet.getProductPrice(group);
      return p ? p.wholesalePrice : 0;
    },
    [sheet],
  );

  const { dogs, addDog, updateDog, deleteDog, totalDaily, totalMonthly } =
    useFeedingList({ resolveSizes, resolveSupplements, resolveSystemPrice });

  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<CalcSnapshot | null>(null);
  const [form, setForm] = useState<Omit<FeedingDog, "id">>(EMPTY);

  const hasValidInputs = Boolean(
    snapshot &&
    snapshot.weight &&
    parseFloat(snapshot.weight) > 0 &&
    snapshot.activityLevel &&
    snapshot.activityLevel.trim() !== "",
  );
  const showAddForm = hasValidInputs;

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as CalcSnapshot | null;
      setSnapshot(detail ?? null);
      setForm(EMPTY);
      setOpen(true);
    };
    window.addEventListener("open-pet-profile", handler);
    return () => window.removeEventListener("open-pet-profile", handler);
  }, []);

  function save() {
    if (!form.petName.trim()) {
      toast.error("Pet name is required.");
      return;
    }
    if (!snapshot || !snapshot.weight || !snapshot.activityLevel) {
      toast.error("Enter your dog's weight and activity level first.");
      return;
    }
    addDog({
      ...form,
      weight: snapshot.weight,
      activityLevel: snapshot.activityLevel,
      size: snapshot.size,
      systemGroup: snapshot.systemGroup ?? "all_life_stage",
      productId: snapshot.productId,
      showSupplement: snapshot.showSupplement ?? true,
    });
    toast.success(`${form.petName} added.`);
    setForm(EMPTY);
    // Return to the calculator to add the next dog.
    setOpen(false);
    // Clear the calculator so the previous dog's values don't linger.
    window.dispatchEvent(new CustomEvent("clear-calculator"));
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  // --- Combined-bag optimization ---
  const combinedOffer = useCombinedOffer(dogs, sheet);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Dog className="h-5 w-5" /> Add Another Pet
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          <p className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
            Add each of your dogs into the calculator to generate a total
            feeding cost.
          </p>

          {/* Add form — only shown when weight & activity are entered in the calculator */}
          {showAddForm && (
            <div className="space-y-3 rounded-lg border border-border/60 p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold">Add This Pet</p>
                <p className="text-xs text-muted-foreground">
                  Add the pet you just entered into the calculator.
                </p>
              </div>
              {snapshot && (
                <p className="text-xs text-muted-foreground">
                  Using calculator: {snapshot.weight} lbs · {snapshot.size} size
                </p>
              )}
              <div className="space-y-1">
                <Label>Pet's Name</Label>
                <Input
                  value={form.petName}
                  onChange={(e) => set("petName", e.target.value)}
                  placeholder="e.g. Buddy"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Breed</Label>
                  <Input
                    value={form.breed}
                    onChange={(e) => set("breed", e.target.value)}
                    placeholder="e.g. Labrador Retriever"
                    list="dog-breed-list"
                  />
                  <datalist id="dog-breed-list">
                    {DOG_BREEDS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1">
                  <Label>Age (years)</Label>
                  <Input
                    value={form.age}
                    onChange={(e) => set("age", e.target.value)}
                    placeholder="e.g. 3"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Sex</Label>
                <RadioGroup
                  value={form.sex}
                  onValueChange={(v) => set("sex", v as "Male" | "Female")}
                  className="flex gap-4"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="Male" id="fd-sex-m" />
                    <Label htmlFor="fd-sex-m" className="font-normal">
                      Male
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="Female" id="fd-sex-f" />
                    <Label htmlFor="fd-sex-f" className="font-normal">
                      Female
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="pt-2">
                <Button
                  onClick={save}
                  className="w-full gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" /> Save & Add Another
                </Button>
              </div>
            </div>
          )}

          {/* Saved dogs list with individual + total costs */}
          {dogs.length > 0 && (
            <div className="space-y-2">
              {dogs.map((d) => (
                <PetFeedingDogCard
                  key={d.id}
                  dog={d}
                  sheet={sheet}
                  updateDog={updateDog}
                  deleteDog={deleteDog}
                />
              ))}

              {/* Combined totals */}
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Total Feeding Cost — All Dogs
                </p>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Daily</span>
                  <span className="font-heading text-xl font-bold text-primary">
                    ${fmt(totalDaily)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Monthly</span>
                  <span className="font-heading text-xl font-bold text-primary">
                    ${fmt(totalMonthly)}
                  </span>
                </div>
              </div>

              {/* Combined-bag optimization offer */}
              {combinedOffer && combinedOffer.isCheaper && (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
                  <div className="flex items-start gap-2">
                    <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-primary">
                        Feed {combinedOffer.groupSize} of your dogs from one{" "}
                        {combinedOffer.sizeLabel} bag of{" "}
                        {getSystemByGroup(combinedOffer.systemGroup)
                          ?.shortName ?? "the same food"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        These {combinedOffer.groupSize} dogs weigh{" "}
                        {fmt(combinedOffer.totalWeightLbs, 0)} lbs combined. A{" "}
                        {combinedOffer.bagWeight}lb {combinedOffer.sizeLabel}{" "}
                        bag fits them all and costs less per serving.
                      </p>
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            Individual bags
                          </span>
                          <span className="font-semibold line-through text-muted-foreground">
                            ${fmt(combinedOffer.perDogDaily)}/day · $
                            {fmt(combinedOffer.perDogMonthly)}/mo
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            One {combinedOffer.sizeLabel} bag
                          </span>
                          <span className="font-semibold text-primary">
                            ${fmt(combinedOffer.combinedDaily)}/day · $
                            {fmt(combinedOffer.combinedMonthly)}/mo
                          </span>
                        </div>
                        {combinedOffer.autoshipDays > 0 && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">
                              Autoship frequency
                            </span>
                            <span className="font-semibold text-foreground">
                              Every {combinedOffer.autoshipDays} days
                            </span>
                          </div>
                        )}
                        <div className="mt-1 flex items-center justify-between border-t border-primary/20 pt-1">
                          <span className="text-xs font-bold uppercase tracking-wider text-primary">
                            You save
                          </span>
                          <span className="font-heading text-base font-bold text-primary">
                            ${fmt(combinedOffer.savingsDaily)}/day · $
                            {fmt(combinedOffer.savingsMonthly)}/mo
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2 border-t border-border/40 pt-4">
          <Button
            className="flex-1 bg-blue-600 text-white hover:bg-blue-700"
            onClick={() => {
              setOpen(false);
              window.dispatchEvent(new CustomEvent("clear-calculator"));
            }}
          >
            Add Another Pet
          </Button>
          <Button
            className="flex-1 bg-blue-600 text-white hover:bg-blue-700"
            onClick={() => setOpen(false)}
          >
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// --- Combined-bag optimization hook ---
// Groups dogs by the nutritional system they're on. For each group of 2+
// dogs eating the SAME food, it takes their combined weight, chooses the
// APPROPRIATE bag size for that combined weight (via recommendSize), and
// compares the cost of feeding them all from that one shared bag vs. each dog
// buying its own individually-sized bag. The shared bag is larger and cheaper
// per serving, so the offer shows the daily + monthly savings. Dogs on
// different foods are never combined; each same-food group is optimized
// independently and the best offer is returned.
function useCombinedOffer(
  dogs: {
    weight: string;
    activityLevel: string;
    size: string;
    systemGroup?: string;
    showSupplement?: boolean;
  }[],
  sheet: SheetData,
) {
  return useMemo(() => {
    if (dogs.length < 2) return null;

    // Group dogs by normalized food group so older records with undefined or
    // full system names are grouped correctly with same-food dogs.
    const groups = new Map<string, typeof dogs>();
    for (const d of dogs) {
      const g = normalizeSystemGroup(d.systemGroup);
      const arr = groups.get(g) ?? [];
      arr.push(d);
      groups.set(g, arr);
    }

    let best: {
      sizeLabel: string;
      bagWeight: number | undefined;
      totalWeightLbs: number;
      perDogDaily: number;
      perDogMonthly: number;
      combinedDaily: number;
      combinedMonthly: number;
      savingsDaily: number;
      savingsMonthly: number;
      autoshipDays: number;
      isCheaper: boolean;
      groupSize: number;
      systemGroup: string;
    } | null = null;

    for (const [group, groupDogs] of groups) {
      if (groupDogs.length < 2) continue;

      const totalWeightLbs = groupDogs.reduce(
        (sum, d) => sum + (parseFloat(d.weight) || 0),
        0,
      );
      if (totalWeightLbs <= 0) continue;

      const sizes = sheet.getSizes(group);
      const supplements = sheet.getSupplementContainers(group);
      const systemPrice = sheet.getProductPrice(group);
      const premiumSystemPrice = systemPrice ? systemPrice.wholesalePrice : 0;

      // Find all available bag options (from smallest to largest)
      const availableBags = [...sizes]
        .filter((s) => (s.bagWeightLbs || 0) > 0)
        .sort((a, b) => (a.bagWeightLbs || 0) - (b.bagWeightLbs || 0));

      if (availableBags.length === 0) continue;

      // Per-dog current cost using each dog's own chosen bag size.
      const perDogDaily = groupDogs.reduce((sum, d) => {
        const dNorm = normalizeSystemGroup(d.systemGroup);
        const dSizes = sheet.getSizes(dNorm);
        const dSupps = sheet.getSupplementContainers(dNorm);
        const dPrice = sheet.getProductPrice(dNorm);
        const dSysPrice = dPrice ? dPrice.wholesalePrice : 0;
        const sizeRow2 = dSizes.find((s) => s.label === d.size);
        const kcalCup = sizeRow2?.kcalCup || 458;
        const bagWeight = sizeRow2?.bagWeightLbs || 8;
        const bagPrice = sizeRow2?.bagPrice || 26.25;
        const res = calculateDailyCost(
          d.weight,
          d.activityLevel,
          kcalCup,
          bagWeight,
          bagPrice,
          dSysPrice,
          d.size,
          dSupps,
          dNorm === "all_life_stage" ? 1 : undefined,
        );
        const includeSupp = d.showSupplement ?? true;
        return (
          sum + (res ? (includeSupp ? res.dailyCost : res.foodDailyCost) : 0)
        );
      }, 0);

      // Preferred recommendation: the bag matching their combined weight
      const recommendedLabel = recommendSize(totalWeightLbs);

      // Evaluate candidate bags: prefer recommended size, then larger bags that provide savings
      for (const sizeRow of availableBags) {
        const bagKcalCup = sizeRow.kcalCup || 458;
        const bagWeightLbs = sizeRow.bagWeightLbs || 8;
        let combinedDaily = 0;
        let combinedTotalDailyServings = 0;

        for (const d of groupDogs) {
          const res = calculateDailyCost(
            d.weight,
            d.activityLevel,
            bagKcalCup,
            bagWeightLbs,
            sizeRow.bagPrice || 26.25,
            premiumSystemPrice,
            sizeRow.label,
            supplements,
            group === "all_life_stage" ? 1 : undefined,
          );
          const includeSupp = d.showSupplement ?? true;
          combinedDaily += res
            ? includeSupp
              ? res.dailyCost
              : res.foodDailyCost
            : 0;
          if (res && bagKcalCup > 0) {
            combinedTotalDailyServings += res.dailyCalories / bagKcalCup;
          }
        }

        const totalServingsInBag = (bagWeightLbs || 0) * 4;
        const autoshipDays =
          combinedTotalDailyServings > 0
            ? Math.round(totalServingsInBag / combinedTotalDailyServings)
            : 0;

        const savingsDaily = perDogDaily - combinedDaily;
        const savingsMonthly = savingsDaily * 30;
        const perDogMonthly = perDogDaily * 30;
        const combinedMonthly = combinedDaily * 30;

        const isRecMatch = sizeRow.label === recommendedLabel;
        const isBetterSavings = !best || savingsDaily > best.savingsDaily;

        if (savingsDaily > 0.005) {
          // If this is the recommended bag for their combined weight, or gives higher savings
          if (isRecMatch || isBetterSavings) {
            best = {
              sizeLabel: sizeRow.label,
              bagWeight: sizeRow.bagWeightLbs,
              totalWeightLbs,
              perDogDaily,
              perDogMonthly,
              combinedDaily,
              combinedMonthly,
              savingsDaily,
              savingsMonthly,
              autoshipDays,
              isCheaper: true,
              groupSize: groupDogs.length,
              systemGroup: group,
            };
          }
        }
      }
    }

    return best;
  }, [dogs, sheet]);
}
