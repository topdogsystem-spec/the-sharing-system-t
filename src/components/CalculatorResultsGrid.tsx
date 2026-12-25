// Results grid for the inline calculator.
// Middle row: Left: 4 stats (Retail, Wholesale, Daily Cups, Autoship Days)
//             Right: Food daily/monthly + Food + Supplement total daily/monthly
// Bottom row: four actions on one row — Restore a Plan, Save This Pet,
//             View Saved Pets, Compare to Your Brand.

import { Info, KeyRound } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useAnimatedNumber, useValuePulse } from "@/hooks/useAnimatedNumber";
import type { CalculatorPanelKey } from "@/components/calculator/CalculatorPanelDeck";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

// Shared look for the four bottom actions so they sit evenly on one row. The
// action whose panel is open is filled orange, so it reads as selected.
const actionClass = (isOpen: boolean) =>
  `inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-2.5 text-[11px] font-bold transition-all active:scale-95 shadow-sm sm:text-xs ${
    isOpen
      ? "border-[#e86c1c] bg-[#e86c1c] text-white"
      : "border-white/20 bg-white/10 text-white hover:bg-white/20"
  }`;

export type CalculatorResultsGridProps = {
  retailPrice: number;
  wholesalePrice: number;
  dailyCups: number;
  autoshipDays: number;
  foodDailyCost: number;
  foodMonthlyCost: number;
  totalDailyCost: number;
  totalMonthlyCost: number;
  /** Whether the supplement is included in this pet's cost. */
  includeSupplement: boolean;
  onIncludeSupplementChange: (v: boolean) => void;
  active: boolean;
  onSaveProfile?: () => void;
  onViewPets?: () => void;
  saveDisabled?: boolean;
  petsCount?: number;
  onToggleCompare?: () => void;
  /** Opens the "Restore a Plan" panel. */
  onRestorePlan?: () => void;
  /** Which action panel is currently open, so its button reads as selected. */
  openPanel?: CalculatorPanelKey | null;
};

export function CalculatorResultsGrid({
  retailPrice,
  wholesalePrice,
  dailyCups,
  autoshipDays,
  foodDailyCost,
  foodMonthlyCost,
  totalDailyCost,
  totalMonthlyCost,
  includeSupplement,
  onIncludeSupplementChange,
  active,
  onSaveProfile,
  onViewPets,
  saveDisabled,
  petsCount = 0,
  onToggleCompare,
  onRestorePlan,
  openPanel = null,
}: CalculatorResultsGridProps) {
  // Animated (count-up) versions of the two daily figures only — the monthly
  // values stay static so the eye isn't pulled in two directions.
  const animatedFoodDaily = useAnimatedNumber(
    active && foodDailyCost > 0 ? foodDailyCost : 0,
  );
  const animatedTotalDaily = useAnimatedNumber(
    active && totalDailyCost > 0 ? totalDailyCost : 0,
  );
  const foodPulse = useValuePulse(
    active && foodDailyCost > 0 ? foodDailyCost : 0,
  );
  const totalPulse = useValuePulse(
    active && totalDailyCost > 0 ? totalDailyCost : 0,
  );

  return (
    <div className="flex flex-col gap-6 pt-2">
      {/* Middle Row: 4 Stats on Left, Food & Food + Supplement Daily/Monthly on Right */}
      {/* The split is measured against the calculator card's own width (the
          `@container` on the card), not the browser window: embedded in the
          contact manager's Calc Stats panel the card is narrower than the
          full-width page, and the two cost figures need the whole row there
          instead of half of it. */}
      <div className="grid grid-cols-1 gap-6 @3xl:grid-cols-12 @3xl:gap-4 @3xl:items-end">
        {/* Left (4 Stats: Retail, Wholesale, Daily Cups, Autoship Days) */}
        {/* Retail/Wholesale can reach 5 digits ($1,234.56), so on wide cards
            they get wider columns than the short Daily Cups / Autoship Days
            figures and a roomier horizontal gap so the numbers never crowd. */}
        <div className="@3xl:col-span-6 grid grid-cols-2 @md:grid-cols-4 @3xl:grid-cols-[1.25fr_1.25fr_0.75fr_0.75fr] gap-x-4 gap-y-3 @md:gap-x-5 justify-items-center items-end">
          {/* Retail */}
          <div className="flex flex-col items-center justify-center text-center">
            <p
              className={`font-heading text-xl sm:text-2xl lg:text-xl tabular-nums tracking-tight line-through ${
                active && retailPrice > 0 ? "text-white" : "text-white/40"
              }`}
            >
              ${active && retailPrice > 0 ? fmt(retailPrice) : "0.00"}
            </p>
            <p className="mt-1 whitespace-nowrap text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60">
              Retail
            </p>
          </div>

          {/* Wholesale */}
          <div className="flex flex-col items-center justify-center text-center">
            <p
              className={`font-heading text-xl sm:text-2xl lg:text-xl tabular-nums tracking-tight ${
                active && wholesalePrice > 0 ? "text-white" : "text-white/40"
              }`}
            >
              ${active && wholesalePrice > 0 ? fmt(wholesalePrice) : "0.00"}
            </p>
            <div className="mt-1 flex items-center justify-center gap-1">
              <span className="whitespace-nowrap text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60">
                Wholesale
              </span>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="text-white/60 hover:text-white"
                      aria-label="Wholesale pricing info"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs border-white/15 bg-[#25461c] text-white">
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
              className={`font-heading text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight ${
                active && dailyCups > 0 ? "text-[#e86c1c]" : "text-white/40"
              }`}
            >
              {active && dailyCups > 0 ? fmt(dailyCups) : "0"}
            </p>
            <p className="mt-1 whitespace-nowrap text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60">
              Daily Cups
            </p>
          </div>

          {/* Autoship Days */}
          <div className="flex flex-col items-center justify-center text-center">
            <p
              className={`font-heading text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight ${
                active && autoshipDays > 0 ? "text-[#e86c1c]" : "text-white/40"
              }`}
            >
              {active && autoshipDays > 0 ? autoshipDays : "0"}
            </p>
            <p className="mt-1 whitespace-nowrap text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60">
              Autoship Days
            </p>
          </div>
        </div>

        {/* Right (Food Cost & Food + Supplement Total, each with Monthly beside).
            A radio beside each figure lets the member include or exclude the
            supplement for this pet — Food + Supplement is the default. */}
        <RadioGroup
          value={includeSupplement ? "supplement" : "food"}
          onValueChange={(v) => onIncludeSupplementChange(v === "supplement")}
          aria-label="Include the supplement with this pet?"
          className="order-first @3xl:order-none @3xl:col-span-6 grid grid-cols-2 gap-3 @md:gap-4 justify-items-center items-end"
        >
          {/* Daily Food Cost */}
          <div className="flex min-w-0 flex-col items-center text-center">
            <div className="flex min-w-0 items-center justify-center gap-1 sm:gap-1.5">
              <p
                className={`shrink-0 whitespace-nowrap font-heading text-3xl sm:text-4xl font-extrabold leading-none tabular-nums tracking-tight origin-center transition-transform duration-300 ease-out ${
                  foodPulse ? "scale-110" : "scale-100"
                } ${active && foodDailyCost > 0 ? "text-white" : "text-white/40"}`}
              >
                ${active && foodDailyCost > 0 ? fmt(animatedFoodDaily) : "0.00"}
              </p>
              <div className="flex shrink-0 flex-col items-start whitespace-nowrap text-left leading-tight">
                <span className="font-heading text-xs sm:text-sm font-bold tabular-nums text-[#e86c1c]">
                  $
                  {active && foodMonthlyCost > 0
                    ? fmt(foodMonthlyCost)
                    : "0.00"}
                </span>
                <span className="text-[10px] sm:text-xs font-semibold text-[#e86c1c]">
                  / month
                </span>
              </div>
            </div>
            <div className="mt-1 flex items-center justify-center gap-1.5">
              <RadioGroupItem
                id="calc-cost-food"
                value="food"
                className="shrink-0 border-white/60 text-white data-[state=checked]:border-[#e86c1c] data-[state=checked]:bg-[#e86c1c]"
              />
              <label
                htmlFor="calc-cost-food"
                className="cursor-pointer text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60"
              >
                Daily Food Cost
              </label>
            </div>
          </div>

          {/* Daily Food + Supplement */}
          <div className="flex min-w-0 flex-col items-center text-center">
            <div className="flex min-w-0 items-center justify-center gap-1 sm:gap-1.5">
              <p
                className={`shrink-0 whitespace-nowrap font-heading text-3xl sm:text-4xl font-extrabold leading-none tabular-nums tracking-tight origin-center transition-transform duration-300 ease-out ${
                  totalPulse ? "scale-110" : "scale-100"
                } ${active && totalDailyCost > 0 ? "text-white" : "text-white/40"}`}
              >
                $
                {active && totalDailyCost > 0
                  ? fmt(animatedTotalDaily)
                  : "0.00"}
              </p>
              <div className="flex shrink-0 flex-col items-start whitespace-nowrap text-left leading-tight">
                <span className="font-heading text-xs sm:text-sm font-bold tabular-nums text-[#e86c1c]">
                  $
                  {active && totalMonthlyCost > 0
                    ? fmt(totalMonthlyCost)
                    : "0.00"}
                </span>
                <span className="text-[10px] sm:text-xs font-semibold text-[#e86c1c]">
                  / month
                </span>
              </div>
            </div>
            <div className="mt-1 flex items-center justify-center gap-1.5">
              <RadioGroupItem
                id="calc-cost-supplement"
                value="supplement"
                className="shrink-0 border-white/60 text-white data-[state=checked]:border-[#e86c1c] data-[state=checked]:bg-[#e86c1c]"
              />
              <label
                htmlFor="calc-cost-supplement"
                className="cursor-pointer whitespace-nowrap text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60"
              >
                Food + Supplement
              </label>
            </div>
          </div>
        </RadioGroup>
      </div>

      {/* Subtle Horizontal Divider */}
      <div className="border-t border-white/10" />

      {/* Bottom Action Row — all four actions on one row on desktop,
          2×2 on phones so the labels stay readable. */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {onRestorePlan && (
          <button
            type="button"
            onClick={onRestorePlan}
            aria-expanded={openPanel === "restore"}
            className={actionClass(openPanel === "restore")}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Restore a Plan
          </button>
        )}

        {onSaveProfile && (
          <button
            type="button"
            onClick={onSaveProfile}
            disabled={saveDisabled}
            aria-expanded={openPanel === "save"}
            className={`${actionClass(openPanel === "save")} ${
              saveDisabled ? "cursor-not-allowed opacity-50" : ""
            }`}
          >
            Save This Pet
          </button>
        )}

        {onViewPets && (
          <button
            type="button"
            onClick={onViewPets}
            aria-expanded={openPanel === "pets"}
            className={actionClass(openPanel === "pets")}
          >
            View Saved Pets{petsCount > 0 ? ` (${petsCount})` : ""}
          </button>
        )}

        {onToggleCompare && (
          <button
            type="button"
            onClick={onToggleCompare}
            aria-expanded={openPanel === "compare"}
            className={actionClass(openPanel === "compare")}
          >
            <span>Compare to Your Brand</span>
            <span className="text-[9px] text-white/70">
              {openPanel === "compare" ? "▲" : "▼"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
