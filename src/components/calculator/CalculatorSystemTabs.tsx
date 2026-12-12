// Food-system selection tabs.
// These live INSIDE the calculator card, directly above the pet inputs, so
// choosing a food is part of the calculator itself rather than a separate row
// of white pill buttons sitting between the carousel and the calculator.
// The strip scrolls horizontally on narrow screens and fits on desktop.

import { NUTRITIONAL_SYSTEMS } from "@/lib/nutritional-systems";

export type CalculatorSystemTabsProps = {
  activeIndex: number;
  onSelect: (index: number) => void;
  className?: string;
};

export function CalculatorSystemTabs({
  activeIndex,
  onSelect,
  className = "",
}: CalculatorSystemTabsProps) {
  return (
    <div className={`mb-5 ${className}`}>
      <div
        role="tablist"
        aria-label="Choose a food system"
        className="flex items-stretch gap-1 overflow-x-auto border-b border-white/15 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {NUTRITIONAL_SYSTEMS.map((sys, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={sys.group}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(idx)}
              className={`relative shrink-0 whitespace-nowrap rounded-t-lg px-3 py-2 text-[11px] font-bold uppercase tracking-wide transition-colors duration-200 sm:px-4 sm:text-xs ${
                isActive
                  ? "bg-white text-[#25461c]"
                  : "text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              {sys.shortName}
              {isActive && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 bg-[#e86c1c]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
