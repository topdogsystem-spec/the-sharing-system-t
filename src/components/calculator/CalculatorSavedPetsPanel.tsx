// Inline "View Saved Pets" panel that slides open inside the calculator card.
//
// Shows every pet entered into the calculator with its individual and combined
// feeding cost, the combined-bag savings offers, the plan code card, and the
// print / export button — the same content the old slide-out carried, now in
// place under the calculator so panels never stack down the page.
//
// Styling matches the calculator card it lives in: dark green surface, white
// text, orange accents. On desktop the pet cards sit two to a row so a long
// list doesn't run the panel far down the page.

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
  /**
   * True when this calculator belongs to a saved contact (the contact manager's
   * Calc Stats tab). Pets saved here are written to that contact, so no restore
   * code is minted and the member's own code must never be shown or printed.
   */
  contactScoped?: boolean;
  /** The feeding plan is being printed — the contact manager stamps it. */
  onPrintPlan?: () => void;
};

export function CalculatorSavedPetsPanel({
  sheet,
  onClose,
  contactScoped = false,
  onPrintPlan,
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
    <div className="rounded-2xl border border-white/15 bg-black/20 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#e86c1c] sm:text-xs">
          <Dog className="h-3.5 w-3.5" />
          Entered Pets
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close saved pets"
          className="-mt-1 shrink-0 rounded-full p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 space-y-4">
        <p className="rounded-lg border border-white/10 bg-black/20 p-3 text-sm text-white/70">
          Here are the pets you&rsquo;ve entered into the calculator with their
          individual and combined feeding costs.
        </p>

        {dogs.length === 0 && (
          <div className="rounded-lg border border-white/15 p-6 text-center text-sm text-white/60">
            No pets entered yet. Enter a dog into the calculator and click
            &ldquo;Save This Pet&rdquo;.
          </div>
        )}

        {dogs.length > 0 && (
          <div className="space-y-2">
            {/* Pet cards: one per row on phones, two per row on desktop. */}
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              {dogs.map((d) => (
                <PetFeedingDogCard
                  key={d.id}
                  dog={d}
                  sheet={sheet}
                  updateDog={updateDog}
                  deleteDog={deleteDog}
                />
              ))}
            </div>

            {/* Combined totals */}
            <div className="rounded-lg border border-[#e86c1c]/30 bg-white/5 p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-white/60">
                Total Feeding Cost — All Dogs
              </p>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-sm text-white/70">Daily</span>
                <span className="font-heading text-xl font-bold text-[#e86c1c]">
                  ${fmt(totalDaily)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-sm text-white/70">Monthly</span>
                <span className="font-heading text-xl font-bold text-[#e86c1c]">
                  ${fmt(totalMonthly)}
                </span>
              </div>
              {totalSavingsDaily > 0 && (
                <div className="mt-2 border-t border-white/10 pt-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#e86c1c]">
                    Potential Savings
                  </p>
                  <p className="mt-1 text-xs text-white/60">
                    You could save ${fmt(totalSavingsDaily)}/day ($
                    {fmt(totalSavingsMonthly)}/month) by combining dogs on the
                    same food into one larger bag — see the options below.
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm text-white/70">Bundled Daily</span>
                    <span className="font-heading text-xl font-bold text-[#e86c1c]">
                      ${fmt(totalDaily - totalSavingsDaily)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-sm text-white/70">
                      Bundled Monthly
                    </span>
                    <span className="font-heading text-xl font-bold text-[#e86c1c]">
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
                className="rounded-lg border border-[#e86c1c]/30 bg-white/5 p-4"
              >
                <div className="flex items-start gap-2">
                  <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#e86c1c]" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#e86c1c]">
                      Feed {offer.groupSize} of your dogs
                      {offer.petNames.length > 0 && (
                        <> ({offer.petNames.join(", ")})</>
                      )}{" "}
                      from one {offer.sizeLabel} bag of{" "}
                      {getSystemByGroup(offer.systemGroup)?.shortName ??
                        "the same food"}
                    </p>
                    <p className="mt-1 text-xs text-white/60">
                      These {offer.groupSize} dogs weigh{" "}
                      {fmt(offer.totalWeightLbs, 0)} lbs combined. A{" "}
                      {offer.bagWeight}lb {offer.sizeLabel} bag fits them all
                      and costs less per serving.
                    </p>
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/60">Individual bags</span>
                        <span className="font-semibold text-white/50 line-through">
                          ${fmt(offer.perDogDaily)}/day · $
                          {fmt(offer.perDogMonthly)}/mo
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/60">
                          One {offer.sizeLabel} bag
                        </span>
                        <span className="font-semibold text-[#e86c1c]">
                          ${fmt(offer.combinedDaily)}/day · $
                          {fmt(offer.combinedMonthly)}/mo
                        </span>
                      </div>
                      {offer.autoshipDays > 0 && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-white/60">
                            Autoship frequency
                          </span>
                          <span className="font-semibold text-white">
                            Every {offer.autoshipDays} days
                          </span>
                        </div>
                      )}
                      <div className="mt-1 flex items-center justify-between border-t border-white/10 pt-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#e86c1c]">
                          You save
                        </span>
                        <span className="font-heading text-base font-bold text-[#e86c1c]">
                          ${fmt(offer.savingsDaily)}/day · $
                          {fmt(offer.savingsMonthly)}/mo
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] italic text-white/50">
                      {offer.includesSupplement
                        ? "Price reflects food plus supplements."
                        : "Price reflects food only."}
                    </p>
                  </div>
                </div>
              </div>
            ))}

            <p className="px-1 text-[11px] text-white/50">
              Life&rsquo;s Abundance allows customers to have two individual
              autoships, and each autoship can vary from 2 weeks to 17 weeks in
              frequency.
            </p>
            <p className="px-1 text-[11px] text-white/50">
              These estimates are based on the Waltham calorie formula and the
              nutritional system selected for each dog. Actual feeding amounts
              may vary.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
          {contactScoped ? (
            <p className="rounded-lg border border-white/15 bg-white/5 p-3 text-[11px] leading-snug text-white/60">
              These pets save to this contact&rsquo;s calculator, so there is no
              restore code here.
            </p>
          ) : (
            <PlanCodeCard petCount={dogs.length} />
          )}
          {dogs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onPrintPlan?.();
                setShowPrint(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20"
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
            showPlanCode={!contactScoped}
            onClose={() => setShowPrint(false)}
          />,
          document.body,
        )}
    </div>
  );
}
