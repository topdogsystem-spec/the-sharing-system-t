// 4-container results grid for the inline calculator.
// Bottom row: Daily Cost, Purchase Price, Daily Cups, Autoship Days.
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
  dailyCost,
  monthlyCost,
  retailPrice,
  wholesalePrice,
  dailyCups,
  autoshipDays,
}: {
  dailyCost: number;
  monthlyCost: number;
  retailPrice: number;
  wholesalePrice: number;
  dailyCups: number;
  autoshipDays: number;
}) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col justify-center rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
          Daily Cost Food + Supplement
        </p>
        <p className="mt-2 font-heading text-2xl font-bold tabular-nums">
          ${fmt(dailyCost)}
        </p>
        <p className="mt-1 text-xs text-white/50">
          ${fmt(monthlyCost)} / month
        </p>
      </div>

      <div className="flex flex-col justify-center rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
          Purchase Price
        </p>
        {retailPrice > 0 && (
          <p className="mt-1 text-sm text-white/50 line-through">
            ${fmt(retailPrice)}
          </p>
        )}
        <p className="font-heading text-2xl font-bold tabular-nums">
          ${fmt(wholesalePrice)}
        </p>
        <div className="mt-1 flex items-center justify-center gap-1">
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

      <div className="flex flex-col justify-center rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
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

      <div className="flex flex-col justify-center rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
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
