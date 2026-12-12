// Print sheet for the Dog Food Advisor Calculator, rendered via portal.
import { useEffect } from "react";
import { ACTIVITY_LABELS } from "@/lib/calculator-math";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

export type PrintSheetProps = {
  productName: string;
  productImage?: string;
  selectedSize: string;
  wholesalePrice: number;
  retailPrice: number;
  bagWeight: number;
  includesCount: number;
  autoshipDays: number;
  compareBrand: string;
  compareOwner: string;
  comparePrice: string;
  compareLbs: string;
  ourDailyCost: number;
  savingsDaily: number | null;
  weight: string;
  activityLevel: string;
  dailyCups: number;
  shareUrl: string;
  onClose: () => void;
};

export function CalculatorPrintSheet({
  productName,
  productImage,
  selectedSize,
  wholesalePrice,
  retailPrice,
  bagWeight,
  includesCount,
  autoshipDays,
  compareBrand,
  compareOwner,
  comparePrice,
  compareLbs,
  ourDailyCost,
  savingsDaily,
  weight,
  activityLevel,
  dailyCups,
  shareUrl,
  onClose,
}: PrintSheetProps) {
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
          /* display:none (not visibility:hidden) so the app's layout height
             doesn't paginate into blank extra sheets. */
          body > *:not(#print-wrapper) { display: none !important; }
          html, body {
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
          }
          #print-wrapper {
            position: static !important;
            inset: auto !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #fff !important;
          }
          #print-wrapper .print-sheet-body {
            max-width: 100% !important;
            /* The page margin is zeroed below, so the breathing room that the
               margin used to give lives here instead. */
            padding: 1cm !important;
          }
          /* Chrome/Safari print their own header (date, title) and footer
             (URL, page number) inside the page margin. A zero margin leaves
             them nowhere to draw, which is the only way to suppress them —
             they are browser chrome, not part of the document. */
          @page { margin: 0; }
        }
      `}</style>
      <div className="print-sheet-body mx-auto max-w-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-gray-200 pb-2 print:hidden">
          <span className="text-xs text-gray-500">
            Calculator Print Preview
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-gray-400 bg-white px-3 py-1 text-xs font-semibold text-gray-800 shadow-sm hover:bg-gray-100"
          >
            Close View
          </button>
        </div>
        <h1 className="mb-1 text-2xl font-bold">{productName}</h1>
        <p className="mb-4 text-sm text-gray-600">
          {selectedSize} System · Dog Food Calculator Results
        </p>
        {productImage && (
          <img
            src={productImage}
            alt={productName}
            className="mb-4 h-32 object-contain"
          />
        )}
        <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <strong>Wholesale System Price:</strong> ${fmt(wholesalePrice)}
          </div>
          {retailPrice > 0 && (
            <div>
              <strong>Retail System Price:</strong> ${fmt(retailPrice)}
            </div>
          )}
          <div>
            <strong>Includes:</strong> {bagWeight}lb bag & {includesCount} ct
            Supplement
          </div>
          <div>
            <strong>Autoship Every:</strong> {autoshipDays} days
          </div>
          <div>
            <strong>Dog Weight:</strong> {weight} lbs
          </div>
          <div>
            <strong>Activity:</strong>{" "}
            {ACTIVITY_LABELS[activityLevel] ?? activityLevel}
          </div>
          <div>
            <strong>Daily Cups:</strong> {fmt(dailyCups)}
          </div>
          <div>
            <strong>Our Daily Cost:</strong> ${fmt(ourDailyCost)}
          </div>
        </div>
        {compareBrand && (
          <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <strong>Competitor:</strong> {compareBrand} (
              {compareOwner || "Unknown"})
            </div>
            <div>
              <strong>Competitor Price:</strong> ${comparePrice} / {compareLbs}{" "}
              lbs
            </div>
            {savingsDaily !== null && (
              <div>
                <strong>Daily Difference:</strong> $
                {fmt(Math.abs(savingsDaily))}
              </div>
            )}
          </div>
        )}
        <div className="mt-6 flex items-center gap-3">
          <div className="text-sm text-gray-600">Scan to view calculator:</div>
          <div
            className="flex h-20 w-20 items-center justify-center rounded border border-gray-300 text-[8px] text-gray-500"
            style={{ wordBreak: "break-all" }}
          >
            {shareUrl}
          </div>
        </div>
      </div>
    </div>
  );
}
