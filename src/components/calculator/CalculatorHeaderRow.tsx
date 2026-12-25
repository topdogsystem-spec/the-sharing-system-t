// Calculator header row.
// Layout (desktop):
// Row 1: Orange instructions above each column:
//        "SELECT YOUR FOOD, ACTIVITY LEVEL, & WEIGHT" (left)
//        "CHOOSE YOUR PREFERRED BAG SIZE" (right)
// Row 2: Food dropdown, Activity Level, Dog's Weight (lbs) inputs (left)
//        Size radio buttons + bag description (right)
// Layout (mobile):
// Vertically stacked with responsive inputs and centered bag size options.
//
// The food dropdown mirrors the system pills above it: it opens on "Select
// Food" and lists the six nutritional systems by the same short names the
// pills use. The pet's name is entered in the Save This Pet panel instead.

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
import { NUTRITIONAL_SYSTEMS } from "@/lib/nutritional-systems";

export type CalculatorHeaderRowProps = {
  /** The chosen food system's group, or "" while the dropdown still reads
   *  "Select Food". */
  foodValue: string;
  onFoodChange: (group: string) => void;
  weight: string;
  onWeightChange: (v: string) => void;
  activityLevel: string;
  onActivityChange: (v: string) => void;
  selectedSize: string;
  onSizeChange: (v: string) => void;
  availableSizes: SizeOption[];
  currentBagWeight: number | string;
  includesCount: number;
  pulseSize: string | null;
  tooltipDismissed: boolean;
  onDismissTooltip: () => void;
};

export function CalculatorHeaderRow({
  foodValue,
  onFoodChange,
  weight,
  onWeightChange,
  activityLevel,
  onActivityChange,
  selectedSize,
  onSizeChange,
  availableSizes,
  currentBagWeight,
  includesCount,
  pulseSize,
  tooltipDismissed,
  onDismissTooltip,
}: CalculatorHeaderRowProps) {
  const foodLabel =
    NUTRITIONAL_SYSTEMS.find((s) => s.group === foodValue)?.shortName ?? "";

  return (
    <div className="pb-4 sm:pb-6">
      {/* Desktop side-by-side / Mobile stacked */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6 lg:items-start">
        {/* Left Column: Food, Activity Level, Dog's Weight */}
        <div className="lg:col-span-7 flex flex-col gap-2">
          {/* Header Instruction */}
          <p className="text-center lg:text-left text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#e86c1c]">
            Select your food, activity level, &amp; weight
          </p>

          {/* 3 Pill Inputs: Food full-width on mobile, Activity + Weight side-by-side */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {/* Food System Dropdown */}
            <div className="col-span-2 sm:col-span-1 min-w-0">
              <Select value={foodValue} onValueChange={onFoodChange}>
                <SelectTrigger
                  aria-label="Select Food"
                  className={`h-10 w-full rounded-xl border border-white/15 bg-black/25 text-xs sm:text-sm font-semibold truncate focus:ring-0 ${
                    foodValue ? "text-white" : "text-white/50"
                  }`}
                >
                  <SelectValue placeholder="Select Food">
                    {foodLabel || "Select Food"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="border-white/15 bg-[#25461c] text-white">
                  {NUTRITIONAL_SYSTEMS.map((sys) => (
                    <SelectItem
                      key={sys.group}
                      value={sys.group}
                      className="hover:bg-white/10"
                    >
                      {sys.shortName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Activity Level Dropdown */}
            <div className="min-w-0">
              <Select
                value={activityLevel}
                onValueChange={(v) => onActivityChange(v)}
              >
                <SelectTrigger
                  className={`h-10 w-full rounded-xl border border-white/15 bg-black/25 text-xs sm:text-sm font-semibold truncate focus:ring-0 ${
                    activityLevel ? "text-white" : "text-white/50"
                  }`}
                >
                  <SelectValue placeholder="Activity Level">
                    {activityLevel
                      ? ACTIVITY_LABELS[activityLevel]
                      : "Activity Level"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="border-white/15 bg-[#25461c] text-white">
                  {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="hover:bg-white/10">
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Dog's Weight */}
            <div className="flex items-center h-10 rounded-xl bg-black/25 px-3 py-1.5 border border-white/15 min-w-0">
              <input
                type="number"
                inputMode="decimal"
                max={200}
                value={weight}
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
          </div>
        </div>

        {/* Right Column: Size Selection */}
        <div className="lg:col-span-5 flex flex-col items-center text-center gap-2 lg:items-end lg:text-right">
          {/* Header Instruction */}
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#e86c1c]">
            Choose your preferred bag size
          </p>

          {/* Size Radios */}
          <div className="flex flex-col items-center lg:items-end">
            <RadioGroup
              value={selectedSize}
              onValueChange={(v) => onSizeChange(v)}
              className="flex items-center gap-3 sm:gap-4 h-10"
            >
              {availableSizes.map((s) => {
                const isRec = pulseSize === s.label;
                return (
                  <label
                    key={s.label}
                    htmlFor={`top-size-${s.label}`}
                    className={`relative flex cursor-pointer items-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors ${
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
                        className="animate-in fade-in slide-in-from-bottom-1 absolute bottom-full left-1/2 z-50 mb-2 w-[200px] -translate-x-1/2 rounded-lg p-2.5 text-[11px] font-medium leading-tight text-white shadow-xl text-left"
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

            {/* Bag description — or, before a size is chosen, how the size is
                picked for the member. */}
            <span className="whitespace-nowrap text-[9px] sm:text-[11px] font-bold uppercase tracking-wider text-white/70">
              {selectedSize
                ? `${currentBagWeight || "—"}LB BAG & ${includesCount}CT SUPPLEMENT`
                : "Bag size suggested from weight"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
