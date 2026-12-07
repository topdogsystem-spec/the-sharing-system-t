// 4-container results grid for the inline calculator.
// Bottom row: Daily Cost, Purchase Price, Daily Cups, Autoship Days.
import { useEffect, useRef, useState } from "react";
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

/** Count-up animated dollar price. */
function AnimatedPrice({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  const raf = useRef<number>(0);
  useEffect(() => {
    const start = display;
    const duration = 400;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setDisplay(start + (value - start) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <>{fmt(display)}</>;
}

export function CalculatorResultsGrid({
  dailyCost,
  monthlyCost,
  retailPrice,
  wholesalePrice,
  dailyCups,
  autoshipDays,
  onSaveProfile,
  onViewPets,
  saveDisabled,
  petsCount = 0,
}: {
  dailyCost: number;
  monthlyCost: number;
  retailPrice: number;
  wholesalePrice: number;
  dailyCups: number;
  autoshipDays: number;
  onSaveProfile?: () => void;
  onViewPets?: () => void;
  saveDisabled?: boolean;
  petsCount?: number;
}) {
  return (
    <div className="flex flex-col items-center gap-4 border-b border-white/10 py-4 sm:flex-row sm:flex-nowrap sm:items-center sm:justify-between sm:gap-6">
      {/* 4 Stats inline without boxed backgrounds */}
      <div className="grid w-full grid-cols-2 justify-items-center gap-6 sm:w-auto sm:grid-cols-4 sm:gap-8 sm:[&>*]:whitespace-nowrap">
        {/* Retail */}
        <div className="flex flex-col items-center justify-center text-center">
          <p
            className={`font-heading text-2xl tabular-nums ${
              retailPrice > 0 ? "text-white" : "text-white/40"
            }`}
          >
            ${retailPrice > 0 ? fmt(retailPrice) : "0.00"}
          </p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/60">
            Retail
          </p>
        </div>

        {/* Wholesale */}
        <div className="flex flex-col items-center justify-center text-center">
          <p
            className={`font-heading text-2xl tabular-nums ${
              wholesalePrice > 0 ? "text-white" : "text-white/40"
            }`}
          >
            ${wholesalePrice > 0 ? fmt(wholesalePrice) : "0.00"}
          </p>
          <div className="mt-1 flex items-center justify-center gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/60">
              Wholesale
            </span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="text-white/60 hover:text-white"
                  >
                    <Info className="h-3.5 w-3.5" />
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

        {/* Daily Cups */}
        <div className="flex flex-col items-center justify-center text-center">
          <p
            className={`font-heading text-2xl font-bold tabular-nums ${
              dailyCups > 0 ? "" : "text-white/40"
            }`}
            style={dailyCups > 0 ? { color: "#e86c1c" } : undefined}
          >
            {dailyCups > 0 ? fmt(dailyCups) : "0"}
          </p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/60">
            Daily Cups
          </p>
        </div>

        {/* Autoship Days */}
        <div className="flex flex-col items-center justify-center text-center">
          <p
            className={`font-heading text-2xl font-bold tabular-nums ${
              autoshipDays > 0 ? "" : "text-white/40"
            }`}
            style={autoshipDays > 0 ? { color: "#e86c1c" } : undefined}
          >
            {autoshipDays > 0 ? autoshipDays : "0"}
          </p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/60">
            Autoship Days
          </p>
        </div>
      </div>

      {/* Action Buttons: Save and Add Another Pet + View Pets */}
      <div className="flex w-full items-stretch justify-center gap-2 self-center sm:w-auto sm:flex-shrink-0 sm:items-center sm:justify-start sm:gap-3 sm:self-auto">
        {onSaveProfile && (
          <button
            type="button"
            onClick={onSaveProfile}
            disabled={saveDisabled}
            style={{
              backgroundColor: saveDisabled ? "#e86c1c55" : "#e86c1c",
              cursor: saveDisabled ? "not-allowed" : "pointer",
            }}
            className="flex-1 whitespace-nowrap rounded-full px-4 py-2.5 text-center text-xs font-bold text-white transition-all hover:opacity-95 active:scale-95 shadow-sm sm:flex-none sm:px-5 sm:text-sm"
          >
            Save & Add Another Pet
          </button>
        )}
        {onViewPets && (
          <button
            type="button"
            onClick={onViewPets}
            className="flex-1 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-center text-xs font-bold text-white transition-all hover:bg-white/20 active:scale-95 shadow-sm sm:flex-none sm:px-5 sm:text-sm"
          >
            View Pets{petsCount > 0 ? ` (${petsCount})` : ""}
          </button>
        )}
      </div>
    </div>
  );
}
