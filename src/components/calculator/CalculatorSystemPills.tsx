// System selection pills, rendered inside the calculator card.
//
// These are the same white / orange pills that used to float above the
// calculator: white background with orange lettering, solid orange with white
// text when selected. They now sit at the top of the green calculator card so
// the carousel above and the calculator read as one connected unit.

import { NUTRITIONAL_SYSTEMS } from "@/lib/nutritional-systems";

export type CalculatorSystemPillsProps = {
  activeIndex: number;
  onSelect: (index: number) => void;
};

export function CalculatorSystemPills({
  activeIndex,
  onSelect,
}: CalculatorSystemPillsProps) {
  return (
    <div className="mb-4 grid grid-cols-3 gap-2 border-b border-white/10 pb-4 sm:mb-5 sm:flex sm:flex-nowrap sm:items-center sm:justify-center sm:gap-2.5 sm:pb-5">
      {NUTRITIONAL_SYSTEMS.map((sys, idx) => {
        const isSelected = idx === activeIndex;
        return (
          <button
            key={sys.group}
            type="button"
            onClick={() => onSelect(idx)}
            aria-pressed={isSelected}
            className={`rounded-full px-3 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 shadow-sm border ${
              isSelected
                ? "bg-[#e86c1c] text-white border-[#e86c1c] shadow-md scale-[1.02]"
                : "bg-white/90 text-[#e86c1c] hover:bg-white border-white/60 hover:border-[#e86c1c]/40"
            }`}
          >
            {sys.shortName}
          </button>
        );
      })}
    </div>
  );
}
