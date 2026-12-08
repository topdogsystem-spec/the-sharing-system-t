// Calculator header row.
// Layout (desktop): Dog's Weight + Activity Level (left), Size radio buttons (middle),
// and Daily Cost display + food/supplement toggles (right).
// Layout (mobile): Row 1: Dog's Weight + Activity Level.
//                  Row 2: Size radio buttons (left) + Daily Cost display (right).

import { X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ACTIVITY_LABELS, type SizeOption } from "@/lib/calculator-math";

export type CalculatorHeaderRowProps = {
  weight: string;
  onWeightChange: (v: string) => void;
  activityLevel: string;
  onActivityChange: (v: string) => void;
  selectedSize: string;
  onSizeChange: (v: string) => void;
  availableSizes: SizeOption[];
  showFood: boolean;
  onToggleFood: () => void;
  showSupplement: boolean;
  onToggleSupplement: () => void;
  dailyCostDisplay: string;
  dailyCostActive: boolean;
  currentBagWeight: number | string;
  includesCount: number;
  pulseSize: string | null;
  tooltipDismissed: boolean;
  onDismissTooltip: () => void;
};

export function CalculatorHeaderRow({
  weight,
  onWeightChange,
  activityLevel,
  onActivityChange,
  selectedSize,
  onSizeChange,
  availableSizes,
  showFood,
  onToggleFood,
  showSupplement,
  onToggleSupplement,
  dailyCostDisplay,
  dailyCostActive,
  currentBagWeight,
  includesCount,
  pulseSize,
  tooltipDismissed,
  onDismissTooltip,
}: CalculatorHeaderRowProps) {
  return (
    <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:flex-nowrap sm:items-end sm:justify-between sm:gap-x-6">
      {/* Dog's Weight + Activity Level (left on desktop, Row 1 on mobile) */}
      <div className="flex w-full flex-row items-center gap-3 sm:w-auto sm:flex-1 sm:max-w-xs">
        <div className="flex flex-1 items-center h-10 rounded-xl bg-black/25 px-3 py-1.5 border border-white/15 min-w-0">
          <input
            type="number"
            inputMode="decimal"
            max={200}
            value={weight}
            autoFocus
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "") {
                onWeightChange("");
                return;
              }
              if (!/^\d*\.?\d*$/.test(v)) return;
              const n = parseFloat(v);
              if (!isNaN(n) && n > 200) return;
              onWeightChange(v);
            }}
            placeholder="Dog's Weight"
            className="w-full min-w-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none bg-transparent text-left text-xs sm:text-sm font-semibold text-white placeholder:text-white/50 focus:outline-hidden"
          />
          <span className="ml-1.5 shrink-0 text-xs sm:text-sm font-semibold text-white/70">
            lbs
          </span>
        </div>

        {/* Activity dropdown styled with border and dropdown icon */}
        <div className="flex-1 min-w-0">
          <Select
            value={activityLevel}
            onValueChange={(v) => onActivityChange(v)}
          >
            <SelectTrigger className="h-10 w-full rounded-xl border border-white/20 bg-black/25 text-xs sm:text-sm font-semibold text-white truncate">
              <SelectValue placeholder="Activity Level">
                {activityLevel
                  ? ACTIVITY_LABELS[activityLevel]
                  : "Activity Level"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Row 2 on mobile / Middle & Right on desktop (sm:contents) */}
      <div className="flex w-full items-end justify-between gap-2 sm:contents">
        {/* Size Radios with Selected Orange Circle & description beneath (middle on desktop) */}
        <div className="flex flex-col items-center sm:items-center shrink-0">
          <RadioGroup
            value={selectedSize}
            onValueChange={(v) => onSizeChange(v)}
            className="flex items-center gap-2 sm:gap-4"
          >
            {availableSizes.map((s) => {
              const isRec = pulseSize === s.label;
              return (
                <label
                  key={s.label}
                  htmlFor={`top-size-${s.label}`}
                  className={`relative flex cursor-pointer items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                    isRec ? "text-orange-300" : "text-white"
                  }`}
                >
                  <RadioGroupItem
                    value={s.label}
                    id={`top-size-${s.label}`}
                    className={`border-white/60 text-white data-[state=checked]:border-[#e86c1c] data-[state=checked]:bg-[#e86c1c] transition-all ${
                      isRec ? "animate-pulse" : ""
                    }`}
                  />
                  <span>{s.label}</span>
                  {isRec && !tooltipDismissed && (
                    <div
                      className="animate-in fade-in slide-in-from-bottom-1 absolute bottom-full left-1/2 z-50 mb-2 w-[200px] -translate-x-1/2 rounded-lg p-2.5 text-[11px] font-medium leading-tight text-white shadow-xl"
                      style={{ backgroundColor: "#e86c1c" }}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onDismissTooltip();
                        }}
                        className="absolute right-1 top-1 text-white/80 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      <p className="pr-3">
                        Based on your pet's weight, we recommend the {s.label}{" "}
                        system.
                      </p>
                      <span
                        className="absolute -bottom-1 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45"
                        style={{ backgroundColor: "#e86c1c" }}
                      />
                    </div>
                  )}
                </label>
              );
            })}
          </RadioGroup>
          <span className="mt-1 whitespace-nowrap text-[9px] sm:text-[11px] font-bold uppercase tracking-wider text-white/70">
            {showSupplement ? (
              <>
                {currentBagWeight || "—"}LB BAG &amp; {includesCount}CT
                SUPPLEMENT
              </>
            ) : (
              <>{currentBagWeight || "—"}LB BAG</>
            )}
          </span>
        </div>

        {/* Daily Cost Big Display + Food / Supplement Toggles (right on desktop) */}
        <div className="flex flex-col items-center sm:items-center shrink-0">
          <span
            className="font-heading text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight leading-none"
            style={{
              color: dailyCostActive ? "#e86c1c" : "rgba(255, 255, 255, 0.4)",
            }}
          >
            {dailyCostDisplay}
          </span>
          <span className="mt-1 flex flex-nowrap items-center justify-center gap-x-1.5 gap-y-0.5 whitespace-nowrap text-[9px] sm:text-[11px] font-bold uppercase tracking-wider text-white/70">
            <button
              type="button"
              onClick={onToggleFood}
              aria-pressed={showFood}
              className="flex items-center gap-1 transition-colors"
            >
              <span
                className={`inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border transition-colors ${
                  showFood
                    ? "border-[#e86c1c] bg-[#e86c1c]"
                    : "border-white/40 bg-transparent"
                }`}
              >
                {showFood && (
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </span>
              <span className="hidden uppercase sm:inline">
                Daily Cost Food
              </span>
              <span className="uppercase sm:hidden">Food Cost</span>
            </button>
            <button
              type="button"
              onClick={onToggleSupplement}
              aria-pressed={showSupplement}
              className="flex items-center gap-1 transition-colors"
            >
              <span
                className={`inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border transition-colors ${
                  showSupplement
                    ? "border-[#e86c1c] bg-[#e86c1c]"
                    : "border-white/40 bg-transparent"
                }`}
              >
                {showSupplement && (
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </span>
              <span className="uppercase">+ Supplement</span>
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
