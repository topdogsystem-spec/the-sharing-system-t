// Print / export sheet for the multi-dog feeding plan. Rendered via portal
// (same pattern as CalculatorPrintSheet) so the browser's print dialog only
// shows this summary, not the rest of the app. Pet owners can use it to
// download (Save as PDF) or print their full feeding routine.
import { useEffect } from "react";
import { ACTIVITY_LABELS } from "@/lib/calculator-math";
import { getSystemByGroup } from "@/lib/nutritional-systems";
import type { FeedingDogWithCost } from "@/hooks/useFeedingList";
import type { CombinedOffer } from "@/hooks/useCombinedOffers";
import { usePlanCode } from "@/hooks/usePlanCode";
import { formatPlanCode } from "@/lib/calculator-plan-schema";
import { PlanQrCode } from "@/components/calculator/PlanQrCode";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

export type FeedingPlanPrintSheetProps = {
  dogs: FeedingDogWithCost[];
  totalDaily: number;
  totalMonthly: number;
  combinedOffers: CombinedOffer[];
  totalSavingsDaily: number;
  totalSavingsMonthly: number;
  /**
   * False for a contact's calculator: the sheet is printed for a prospect, so
   * the member's own restore code and QR must not appear on it.
   */
  showPlanCode?: boolean;
  onClose: () => void;
};

export function FeedingPlanPrintSheet({
  dogs,
  totalDaily,
  totalMonthly,
  combinedOffers,
  totalSavingsDaily,
  totalSavingsMonthly,
  showPlanCode = true,
  onClose,
}: FeedingPlanPrintSheetProps) {
  // The restore code for the plan currently in the calculator (if saved), so
  // the printed sheet can carry it back to the calculator later. `dirty` means
  // the pets changed after the last save — the code still works, it just
  // restores the previous snapshot until the plan is saved again.
  const { code: planCode, dirty: planDirty } = usePlanCode();

  useEffect(() => {
    let closed = false;
    const finish = () => {
      if (!closed) {
        closed = true;
        onClose();
      }
    };

    window.addEventListener("afterprint", finish);

    const t = setTimeout(() => {
      window.print();
    }, 300);

    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", finish);
    };
  }, [onClose]);

  return (
    <div
      id="print-wrapper"
      className="fixed inset-0 z-[100] bg-white p-8 text-black"
      style={{ printColorAdjust: "exact" }}
    >
      <style>{`
        @media print {
          /* Hide the app with display:none. visibility:hidden keeps the whole
             page's layout height, so the browser paginates the invisible page
             and prints blank extra sheets after the plan. */
          body > *:not(#print-wrapper) { display: none !important; }
          html, body {
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
          }
          /* Static (not fixed/absolute) so the sheet flows at its natural
             height instead of being clipped to one viewport and spilling. */
          #print-wrapper {
            position: static !important;
            inset: auto !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #fff !important;
          }
          /* The sheet must fit the printable width, or anything pinned to the
             right edge (the restore-code QR) gets clipped off the page. */
          #print-wrapper .print-sheet-body {
            max-width: 100% !important;
            /* The page margin is zeroed below, so the breathing room that the
               margin used to give lives here instead. */
            padding: 1cm !important;
          }
          #print-wrapper tr,
          #print-wrapper .break-inside-avoid { break-inside: avoid; }
          /* Chrome/Safari print their own header (date, title) and footer
             (URL, page number) inside the page margin. A zero margin leaves
             them nowhere to draw, which is the only way to suppress them —
             they are browser chrome, not part of the document. */
          @page { margin: 0; }
        }
      `}</style>
      <div className="print-sheet-body mx-auto max-w-3xl">
        <div className="mb-3 flex items-center justify-between border-b border-gray-200 pb-2 print:hidden">
          <span className="text-xs text-gray-500">
            Feeding Plan Print Preview
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-gray-400 bg-white px-3 py-1 text-xs font-semibold text-gray-800 shadow-sm hover:bg-gray-100"
          >
            Close View
          </button>
        </div>

        <h1 className="mb-4 text-2xl font-bold">Feeding Plan</h1>

        {/* Per-dog table */}
        <table className="mb-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th className="py-1 pr-2">Pet</th>
              <th className="py-1 pr-2">Breed</th>
              <th className="py-1 pr-2">Age</th>
              <th className="py-1 pr-2">Sex</th>
              <th className="py-1 pr-2">Weight</th>
              <th className="py-1 pr-2">Activity</th>
              <th className="py-1 pr-2">Food</th>
              <th className="py-1 pr-2 whitespace-nowrap">Size</th>
              <th className="py-1 pr-2 whitespace-nowrap text-right">Cups</th>
              <th className="py-1 pr-2 text-right">Daily</th>
              <th className="py-1 pr-2 text-right">Monthly</th>
              <th className="py-1 text-right">Autoship</th>
            </tr>
          </thead>
          <tbody>
            {dogs.map((d) => {
              const sys = getSystemByGroup(d.systemGroup);
              return (
                <tr key={d.id} className="border-b border-gray-300 align-top">
                  <td className="py-1 pr-2 font-semibold">{d.petName}</td>
                  <td className="py-1 pr-2">{d.breed || "—"}</td>
                  <td className="py-1 pr-2">{d.age || "—"}</td>
                  <td className="py-1 pr-2">
                    {d.sex ? (d.sex === "Female" ? "F" : "M") : "—"}
                  </td>
                  <td className="py-1 pr-2">{d.weight} lbs</td>
                  <td className="py-1 pr-2">
                    {ACTIVITY_LABELS[d.activityLevel] ?? d.activityLevel}
                  </td>
                  <td className="py-1 pr-2">{sys?.shortName ?? "—"}</td>
                  <td className="py-1 pr-2 whitespace-nowrap">
                    <div>{d.size}</div>
                    <div className="mt-0.5 whitespace-nowrap text-[10px] text-gray-500">
                      {d.showSupplement ? "Food + Supp" : "Food"}
                    </div>
                  </td>
                  <td className="py-1 pr-2 text-right tabular-nums">
                    {d.dailyCups > 0 ? fmt(d.dailyCups) : "—"}
                  </td>
                  <td className="py-1 pr-2 text-right">${fmt(d.dailyCost)}</td>
                  <td className="py-1 pr-2 text-right">
                    ${fmt(d.monthlyCost)}
                  </td>
                  <td className="py-1 text-right">
                    {d.autoshipDays > 0 ? `${d.autoshipDays} days` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-black font-bold">
              <td className="py-1 pr-2" colSpan={9}>
                Total — All Dogs
              </td>
              <td className="py-1 pr-2 text-right">${fmt(totalDaily)}</td>
              <td className="py-1 pr-2 text-right">${fmt(totalMonthly)}</td>
              <td className="py-1" />
            </tr>
          </tfoot>
        </table>

        {/* Combined-bag savings offers */}
        {combinedOffers.length > 0 && (
          <div className="mb-4">
            <h2 className="mb-2 text-lg font-bold">
              Combined-Bag Savings Recommendations
            </h2>
            {combinedOffers.map((offer) => (
              <div
                key={offer.systemGroup}
                className="mb-3 border border-gray-400 p-3"
              >
                <p className="font-semibold">
                  Feed {offer.groupSize} of your dogs
                  {offer.petNames.length > 0 && (
                    <> ({offer.petNames.join(", ")})</>
                  )}{" "}
                  from one {offer.sizeLabel} bag of{" "}
                  {getSystemByGroup(offer.systemGroup)?.shortName ??
                    "the same food"}
                </p>
                <p className="text-sm text-gray-700">
                  Combined weight: {fmt(offer.totalWeightLbs, 0)} lbs · One{" "}
                  {offer.bagWeight ?? "—"}lb {offer.sizeLabel} bag fits them
                  all.
                </p>
                <table className="mt-2 w-full text-sm">
                  <tbody>
                    <tr>
                      <td className="pr-4 text-gray-600">Individual bags</td>
                      <td className="text-right">
                        ${fmt(offer.perDogDaily)}/day · $
                        {fmt(offer.perDogMonthly)}/mo
                      </td>
                    </tr>
                    <tr>
                      <td className="pr-4 text-gray-600">
                        One {offer.sizeLabel} bag
                      </td>
                      <td className="text-right">
                        ${fmt(offer.combinedDaily)}/day · $
                        {fmt(offer.combinedMonthly)}/mo
                      </td>
                    </tr>
                    {offer.autoshipDays > 0 && (
                      <tr>
                        <td className="pr-4 text-gray-600">
                          Autoship frequency
                        </td>
                        <td className="text-right">
                          Every {offer.autoshipDays} days
                        </td>
                      </tr>
                    )}
                    <tr className="border-t border-gray-300 font-bold">
                      <td className="pr-4 pt-1">You save</td>
                      <td className="pt-1 text-right">
                        ${fmt(offer.savingsDaily)}/day · $
                        {fmt(offer.savingsMonthly)}/mo
                      </td>
                    </tr>
                    <tr>
                      <td
                        className="pr-4 pt-1 text-xs italic text-gray-500"
                        colSpan={2}
                      >
                        {offer.includesSupplement
                          ? "Price reflects food plus supplements."
                          : "Price reflects food only."}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ))}
            {totalSavingsDaily > 0 && (
              <div className="border-2 border-black p-3">
                <p className="font-bold">
                  Total Potential Savings: ${fmt(totalSavingsDaily)}/day · $
                  {fmt(totalSavingsMonthly)}/month
                </p>
                <p className="text-sm text-gray-700">
                  Bundled feeding cost: ${fmt(totalDaily - totalSavingsDaily)}
                  /day · ${fmt(totalMonthly - totalSavingsMonthly)}/month
                </p>
              </div>
            )}
          </div>
        )}

        {showPlanCode && planCode && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 break-inside-avoid border-t border-gray-300 pt-2 text-xs leading-normal">
            <div className="min-w-0 flex-1">
              <p className="m-0 font-bold">
                Restore code: {formatPlanCode(planCode)}
              </p>
              <p className="m-0 text-gray-600">
                Enter this code in the Dog Food Calculator to bring back every
                pet and comparison detail on any device.
              </p>
              <p className="m-0 mt-1 text-gray-600">
                Or scan the QR code with your phone to open this plan.
              </p>
              {planDirty && (
                <p className="m-0 mt-1 text-gray-600">
                  Heads up: the calculator has changed since this code was
                  saved. Press Save My Plan in the calculator to update it.
                </p>
              )}
            </div>
            <PlanQrCode code={planCode} size={96} />
          </div>
        )}

        <div className="mt-3 text-xs leading-normal">
          {combinedOffers.length > 0 && (
            <p className="m-0 text-gray-600">
              Life's Abundance allows customers to have two individual
              autoships, and each autoship can vary from 2 weeks to 17 weeks in
              frequency.
            </p>
          )}
          <p className="m-0 text-gray-500">
            These estimates are based on the Waltham calorie formula and the
            nutritional system selected for each dog. Actual feeding amounts may
            vary.
          </p>
        </div>
      </div>
    </div>
  );
}
