// Food-system selection pills.
// These sit ABOVE the calculator card (between the carousel and the
// calculator) as a row of white pill buttons, so choosing a food is a separate
// step from filling in the calculator itself. The row wraps on narrow screens.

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
                ? "border-primary/40 bg-card text-foreground shadow-md ring-2 ring-primary/25"
                : "border-border bg-card/70 text-muted-foreground hover:bg-card hover:text-foreground"
            }`}
          >
            {sys.shortName}
          </button>
        );
      })}
    </div>
  );
}
