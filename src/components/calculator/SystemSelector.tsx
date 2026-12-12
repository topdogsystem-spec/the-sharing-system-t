// Food-system selection pills.
// These sit ABOVE the calculator card (between the carousel and the
// calculator) as a row of white pill buttons, so choosing a food is a separate
// step from filling in the calculator itself. The row wraps on narrow screens.
//
// Colouring matches the calculator's accent: orange lettering on a white pill,
// and a solid orange pill with white lettering once selected.

import { NUTRITIONAL_SYSTEMS } from "@/lib/nutritional-systems";

export type SystemSelectorProps = {
  activeIndex: number;
  onSelect: (index: number) => void;
  className?: string;
};

export function SystemSelector({
  activeIndex,
  onSelect,
  className = "",
}: SystemSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Choose a food system"
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
    >
      {NUTRITIONAL_SYSTEMS.map((sys, idx) => {
        const isActive = idx === activeIndex;
        return (
          <button
            key={sys.group}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(idx)}
            className={`rounded-full border px-4 py-2 text-[11px] font-bold uppercase tracking-wide transition-all duration-200 sm:text-xs ${
              isActive
                ? "border-calc-orange bg-calc-orange text-white shadow-md"
                : "border-calc-orange/40 bg-card text-calc-orange hover:border-calc-orange hover:bg-calc-orange/10"
            }`}
          >
            {sys.shortName}
          </button>
        );
      })}
    </div>
  );
}
