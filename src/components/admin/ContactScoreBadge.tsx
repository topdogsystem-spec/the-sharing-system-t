// The prospect temperature pill. Clicking it opens a short explanation of how
// the heat score is calculated (see ContactScoreExplainer).
//
// The score sits inline beside the tier label (WARM 54 / HOT 88) so the pill
// reads as a single ranking chip.
//
// Tier styling stays on design tokens (see src/styles.css): hot is a solid dark
// red chip with white lettering, warm is a pale red chip with red lettering, and
// the two cooler tiers stay neutral. No hardcoded colors.

import { cn } from "@/lib/utils";
import type { ContactTier } from "@/lib/contact-types";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ContactScoreExplainer, TIER_STYLES } from "./ContactScoreExplainer";

export function ContactScoreBadge({
  tier,
  score,
  showScore = true,
  className,
}: {
  tier: ContactTier;
  score?: number;
  showScore?: boolean;
  className?: string;
}) {
  const { label, className: tierClass, Icon } = TIER_STYLES[tier];
  const hasScore = showScore && typeof score === "number";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={
            hasScore
              ? `${label} prospect, score ${score} — how heat is scored`
              : `${label} prospect — how heat is scored`
          }
          className={cn(
            "inline-flex items-center justify-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
            tierClass,
            className,
          )}
        >
          <Icon className="h-3 w-3" />
          {label}
          {hasScore && (
            <span className="text-xs font-extrabold leading-none tabular-nums opacity-90">
              {score}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <ContactScoreExplainer tier={tier} score={score} />
      </PopoverContent>
    </Popover>
  );
}
