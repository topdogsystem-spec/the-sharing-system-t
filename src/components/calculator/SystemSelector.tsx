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
            className={`rounded-full px-5 py-2.5 text-sm sm:text-base font-bold transition-all duration-200 shadow-md ${
              isActive
                ? "bg-[#e86c1c] text-white shadow-[#e86c1c]/25"
                : "bg-white text-[#d9651a] hover:bg-white/95 hover:shadow-lg border-0"
            }`}
          >
            {sys.shortName}
          </button>
        );
      })}
    </div>
  );
}
