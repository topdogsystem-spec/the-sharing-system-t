// 4-container results grid for the inline calculator.
import { Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

export function CalculatorResultsGrid({
  selectedSize,
  bagWeight,
  includesCount,
  retailPrice,
  wholesalePrice,
  bagPriceRetail,
  dailyCups,
  autoshipDays,
}: {
  selectedSize: string;
  bagWeight: number;
  includesCount: number;
  retailPrice: number;
  wholesalePrice: number;
  bagPriceRetail: number;
  dailyCups: number;
  autoshipDays: number;
}) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
          {selectedSize} System
        </p>
        <p className="mt-2 text-sm text-white/80">
          Includes {bagWeight || "—"}lb bag & {includesCount} ct Companion
          Supplement
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
          Purchase Price
        </p>
        {bagPriceRetail > 0 && (
          <p className="mt-1 text-sm text-white/50 line-through">
            ${fmt(bagPriceRetail)}
          </p>
        )}
        <p className="font-heading text-2xl font-bold tabular-nums">
          ${fmt(wholesalePrice)}
        </p>
        <div className="mt-1 flex items-center gap-1">
          <span className="text-xs text-white/60">Wholesale</span>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="text-white/50 hover:text-white animate-pulse"
                >
                  <Info className="h-3 w-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                Contact the Independent Field Rep of this page for wholesale
                pricing.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
          Daily Cups
        </p>
        <p className="mt-2 font-heading text-2xl font-bold tabular-nums">
          {dailyCups > 0 ? `${fmt(dailyCups)}` : "0"}
          <span className="ml-1 text-sm font-normal text-white/60">
            cups/day
          </span>
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
          Autoship Days
        </p>
        <p className="mt-2 font-heading text-2xl font-bold tabular-nums">
          {autoshipDays > 0 ? autoshipDays : "0"}
          <span className="ml-1 text-sm font-normal text-white/60">Days</span>
        </p>
      </div>
    </div>
  );
}
