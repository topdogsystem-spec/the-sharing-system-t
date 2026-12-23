// The prospect temperature pill. Clicking it opens a short explanation of how
// the heat score is calculated (see ContactScoreExplainer).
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
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label} prospect — how heat is scored`}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
            tierClass,
            className,
          )}
        >
          <Icon className="h-3 w-3" />
          {label}
          {showScore && typeof score === "number" && (
            <span className="tabular-nums opacity-80">{score}</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <ContactScoreExplainer tier={tier} score={score} />
      </PopoverContent>
    </Popover>
  );
}
