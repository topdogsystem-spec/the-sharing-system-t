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
  bagPriceRetail: number;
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
  bagPriceRetail,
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
    const t = setTimeout(() => {
      window.print();
    }, 300);
    return () => {
      clearTimeout(t);
      onClose();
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
          body * { visibility: hidden !important; }
          #print-wrapper, #print-wrapper * { visibility: visible !important; }
          #print-wrapper { position: absolute; inset: 0; }
          @page { margin: 1cm; }
        }
      `}</style>
      <div className="mx-auto max-w-2xl">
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
            <strong>Wholesale Price:</strong> ${fmt(wholesalePrice)}
          </div>
          {bagPriceRetail > 0 && (
            <div>
              <strong>Retail Bag Price:</strong> ${fmt(bagPriceRetail)}
            </div>
          )}
          {retailPrice > 0 && (
            <div>
              <strong>Retail Price:</strong> ${fmt(retailPrice)}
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
