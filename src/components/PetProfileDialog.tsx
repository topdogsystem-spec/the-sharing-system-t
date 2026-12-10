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
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Plus, Dog, PackageCheck, Printer } from "lucide-react";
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
import { FeedingPlanPrintSheet } from "@/components/FeedingPlanPrintSheet";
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
  petName?: string;
  name?: string;
  weight?: string;
  activityLevel?: string;
  size?: string;
  nutritionalSystem?: string;
  systemGroup?: string;
  productId?: number;
  dailyCost?: number;
  showSupplement?: boolean;
  mode?: "add" | "view";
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
  const [showPrint, setShowPrint] = useState(false);

  const isViewOnly = snapshot?.mode === "view";
  const hasValidInputs = Boolean(
    !isViewOnly &&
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
      setForm({
        ...EMPTY,
        petName: detail?.petName ?? detail?.name ?? "",
      });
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
      size: snapshot.size ?? "Small",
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

  // --- Combined-bag optimization offers (one per food group with 2+ dogs) ---
  const combinedOffers = useCombinedOffers(dogs, sheet);

  // Sum the savings across all qualifying food groups for the totals card.
  const totalSavingsDaily = combinedOffers.reduce(
    (sum, o) => sum + o.savingsDaily,
    0,
  );
  const totalSavingsMonthly = combinedOffers.reduce(
    (sum, o) => sum + o.savingsMonthly,
    0,
  );

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto sm:max-w-md"
        >
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Dog className="h-5 w-5" />{" "}
              {isViewOnly ? "Entered Pets" : "Add Another Pet"}
            </SheetTitle>
          </SheetHeader>

          <div className="mt-4 space-y-4">
            <p className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
              {isViewOnly
                ? "Here are the pets you've entered into the calculator with their individual and combined feeding costs."
                : "Add each of your dogs into the calculator to generate a total feeding cost."}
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
                    Using calculator: {snapshot.weight} lbs · {snapshot.size}{" "}
                    size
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
            {dogs.length === 0 && isViewOnly && (
              <div className="rounded-lg border border-border/60 p-6 text-center text-sm text-muted-foreground">
                No pets entered yet. Enter a dog into the calculator and click
                &ldquo;Save &amp; Add More Pet&rsquo;s&rdquo;.
              </div>
            )}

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
                    <span className="text-sm text-muted-foreground">
                      Monthly
                    </span>
                    <span className="font-heading text-xl font-bold text-primary">
                      ${fmt(totalMonthly)}
                    </span>
                  </div>
                  {totalSavingsDaily > 0 && (
                    <div className="mt-2 border-t border-primary/20 pt-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary">
                        Potential Savings
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        You could save ${fmt(totalSavingsDaily)}/day ($
                        {fmt(totalSavingsMonthly)}/month) by combining dogs on
                        the same food into one larger bag — see the options
                        below.
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">
                          Bundled Daily
                        </span>
                        <span className="font-heading text-xl font-bold text-primary">
                          ${fmt(totalDaily - totalSavingsDaily)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">
                          Bundled Monthly
                        </span>
                        <span className="font-heading text-xl font-bold text-primary">
                          ${fmt(totalMonthly - totalSavingsMonthly)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Combined-bag optimization offers (one card per system grouping) */}
                {combinedOffers.map((offer) => (
                  <div
                    key={offer.systemGroup}
                    className="rounded-lg border border-primary/30 bg-primary/5 p-4"
                  >
                    <div className="flex items-start gap-2">
                      <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-primary">
                          Feed {offer.groupSize} of your dogs
                          {offer.petNames.length > 0 && (
                            <> ({offer.petNames.join(", ")})</>
                          )}{" "}
                          from one {offer.sizeLabel} bag of{" "}
                          {getSystemByGroup(offer.systemGroup)?.shortName ??
                            "the same food"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          These {offer.groupSize} dogs weigh{" "}
                          {fmt(offer.totalWeightLbs, 0)} lbs combined. A{" "}
                          {offer.bagWeight}lb {offer.sizeLabel} bag fits them
                          all and costs less per serving.
                        </p>
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">
                              Individual bags
                            </span>
                            <span className="font-semibold line-through text-muted-foreground">
                              ${fmt(offer.perDogDaily)}/day · $
                              {fmt(offer.perDogMonthly)}/mo
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">
                              One {offer.sizeLabel} bag
                            </span>
                            <span className="font-semibold text-primary">
                              ${fmt(offer.combinedDaily)}/day · $
                              {fmt(offer.combinedMonthly)}/mo
                            </span>
                          </div>
                          {offer.autoshipDays > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">
                                Autoship frequency
                              </span>
                              <span className="font-semibold text-foreground">
                                Every {offer.autoshipDays} days
                              </span>
                            </div>
                          )}
                          <div className="mt-1 flex items-center justify-between border-t border-primary/20 pt-1">
                            <span className="text-xs font-bold uppercase tracking-wider text-primary">
                              You save
                            </span>
                            <span className="font-heading text-base font-bold text-primary">
                              ${fmt(offer.savingsDaily)}/day · $
                              {fmt(offer.savingsMonthly)}/mo
                            </span>
                          </div>
                        </div>
                        <p className="mt-2 text-[11px] italic text-muted-foreground">
                          {offer.includesSupplement
                            ? "Price reflects food plus supplements."
                            : "Price reflects food only."}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                <p className="px-1 text-[11px] text-muted-foreground">
                  Life's Abundance allows customers to have two individual
                  autoships, and each autoship can vary from 2 weeks to 17 weeks
                  in frequency.
                </p>
                <p className="px-1 text-[11px] text-muted-foreground">
                  These estimates are based on the Waltham calorie formula and
                  the nutritional system selected for each dog. Actual feeding
                  amounts may vary.
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-border/40 pt-4">
            {dogs.length > 0 && (
              <Button
                variant="outline"
                className="w-full gap-1.5"
                onClick={() => setShowPrint(true)}
              >
                <Printer className="h-4 w-4" /> Print / Export Feeding Plan
              </Button>
            )}
            <div className="flex gap-2">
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
          </div>
        </SheetContent>
      </Sheet>

      {showPrint &&
        typeof document !== "undefined" &&
        createPortal(
          <FeedingPlanPrintSheet
            dogs={dogs}
            totalDaily={totalDaily}
            totalMonthly={totalMonthly}
            combinedOffers={combinedOffers}
            totalSavingsDaily={totalSavingsDaily}
            totalSavingsMonthly={totalSavingsMonthly}
            onClose={() => setShowPrint(false)}
          />,
          document.body,
        )}
    </>
  );
}

// --- Combined-bag optimization hook ---
// Groups dogs by the nutritional system they're on. For each group of 2+
// dogs eating the SAME food, it evaluates the available bag sizes and picks
// the best shared bag that saves money over each dog buying individually.
// Returns an array of offers (one per qualifying food group) so multiple
// suggestions are displayed when dogs are split across different foods.
export type CombinedOffer = {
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
  petNames: string[];
  includesSupplement: boolean;
};

function useCombinedOffers(
  dogs: {
    petName?: string;
    weight: string;
    activityLevel: string;
    size: string;
    systemGroup?: string;
    showSupplement?: boolean;
  }[],
  sheet: SheetData,
): CombinedOffer[] {
  return useMemo(() => {
    if (dogs.length < 2) return [];

    // Group dogs by normalized food group so dogs on the same system group up.
    const groups = new Map<string, typeof dogs>();
    for (const d of dogs) {
      const g = normalizeSystemGroup(d.systemGroup);
      const arr = groups.get(g) ?? [];
      arr.push(d);
      groups.set(g, arr);
    }

    const offers: CombinedOffer[] = [];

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

      const recommendedLabel = recommendSize(totalWeightLbs);
      let bestForGroup: CombinedOffer | null = null;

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
        const isBetterSavings =
          !bestForGroup || savingsDaily > bestForGroup.savingsDaily;

        if (savingsDaily > 0.005) {
          if (isRecMatch || isBetterSavings) {
            bestForGroup = {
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
              petNames: groupDogs
                .map((d) => d.petName)
                .filter((n): n is string => Boolean(n && n.trim())),
              includesSupplement: groupDogs.some(
                (d) => d.showSupplement ?? true,
              ),
            };
          }
        }
      }

      if (bestForGroup && bestForGroup.isCheaper) {
        offers.push(bestForGroup);
      }
    }

    return offers;
  }, [dogs, sheet]);
}
