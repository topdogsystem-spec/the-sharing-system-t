// Inline "View Saved Pets" panel that slides open inside the calculator card.
//
// Shows every pet entered into the calculator with its individual and combined
// feeding cost, the combined-bag savings offers, the plan code card, and the
// print / export button — the same content the old slide-out carried, now in
// place under the calculator so panels never stack down the page.

import { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { Dog, PackageCheck, Printer, X } from "lucide-react";
import { useFeedingList } from "@/hooks/useFeedingList";
import type { SheetData } from "@/hooks/useSheetData";
import { PetFeedingDogCard } from "@/components/PetFeedingDogCard";
import { FeedingPlanPrintSheet } from "@/components/FeedingPlanPrintSheet";
import { PlanCodeCard } from "@/components/calculator/PlanCodeCard";
import { useCombinedOffers } from "@/hooks/useCombinedOffers";
import { getSystemByGroup } from "@/lib/nutritional-systems";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

export type CalculatorSavedPetsPanelProps = {
  sheet: SheetData;
  onClose: () => void;
};

export function CalculatorSavedPetsPanel({
  sheet,
  onClose,
}: CalculatorSavedPetsPanelProps) {
  const resolveSizes = sheet.getSizes;
  const resolveSupplements = sheet.getSupplementContainers;
  const resolveSystemPrice = useCallback(
    (group: string) => {
      const p = sheet.getProductPrice(group);
      return p ? p.wholesalePrice : 0;
    },
    [sheet],
  );

  const { dogs, updateDog, deleteDog, totalDaily, totalMonthly } =
    useFeedingList({ resolveSizes, resolveSupplements, resolveSystemPrice });

  const [showPrint, setShowPrint] = useState(false);

  const combinedOffers = useCombinedOffers(dogs, sheet);
  const totalSavingsDaily = combinedOffers.reduce(
    (sum, o) => sum + o.savingsDaily,
    0,
  );
  const totalSavingsMonthly = combinedOffers.reduce(
    (sum, o) => sum + o.savingsMonthly,
    0,
  );

  return (
    <div className="rounded-2xl border border-white/15 bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#e86c1c] sm:text-xs">
          <Dog className="h-3.5 w-3.5" />
          Entered Pets
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close saved pets"
          className="-mt-1 shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 space-y-4">
        <p className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
          Here are the pets you&rsquo;ve entered into the calculator with their
          individual and combined feeding costs.
        </p>

        {dogs.length === 0 && (
          <div className="rounded-lg border border-border/60 p-6 text-center text-sm text-muted-foreground">
            No pets entered yet. Enter a dog into the calculator and click
            &ldquo;Save This Pet&rdquo;.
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
                <span className="text-sm text-muted-foreground">Monthly</span>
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
                    {fmt(totalSavingsMonthly)}/month) by combining dogs on the
                    same food into one larger bag — see the options below.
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
                      {offer.bagWeight}lb {offer.sizeLabel} bag fits them all
                      and costs less per serving.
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
              Life&rsquo;s Abundance allows customers to have two individual
              autoships, and each autoship can vary from 2 weeks to 17 weeks in
              frequency.
            </p>
            <p className="px-1 text-[11px] text-muted-foreground">
              These estimates are based on the Waltham calorie formula and the
              nutritional system selected for each dog. Actual feeding amounts
              may vary.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-border/40 pt-3">
          <PlanCodeCard petCount={dogs.length} />
          {dogs.length > 0 && (
            <button
              type="button"
              onClick={() => setShowPrint(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border/60 px-4 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Export Feeding Plan
            </button>
          )}
        </div>
      </div>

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
    </div>
  );
}
