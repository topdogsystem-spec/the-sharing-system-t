// The prospect heat circle: the score number inside a tier-colored circle with
// the tier word underneath (HOT / WARM / COOL / COLD). It replaces the old
// initials avatar and the temperature pill — one chip now carries both the
// ranking number and the temperature.
//
// Clicking it opens the same heat explainer the pill used to.
//
// Tier styling stays on design tokens (see src/styles.css): every circle is a
// white disc with a thick ring and a number in that tier's own temperature
// color — bright red for hot, deep red for warm, blue for cool, grey for cold.
// No hardcoded colors.

import { cn } from "@/lib/utils";
import type { ContactTier } from "@/lib/contact-types";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ContactScoreExplainer, TIER_STYLES } from "./ContactScoreExplainer";

// Ring + number share the tier's temperature color; the disc itself stays white
// (bg-card) so the ring and the score carry the temperature.
const CIRCLE_STYLES: Record<ContactTier, string> = {
  hot: "border-prospect-hot text-prospect-hot",
  warm: "border-prospect-warm-foreground text-prospect-warm-foreground",
  cool: "border-primary text-primary",
  cold: "border-muted-foreground text-muted-foreground",
};

const LABEL_STYLES: Record<ContactTier, string> = {
  hot: "text-prospect-hot-label",
  warm: "text-prospect-warm-foreground",
  cool: "text-muted-foreground",
  cold: "text-muted-foreground",
};

const SIZES = {
  sm: {
    circle: "h-9 w-9 text-[13px]",
    label: "text-[9px]",
    icon: "h-2.5 w-2.5",
  },
  md: {
    circle: "h-11 w-11 text-base",
    label: "text-[10px]",
    icon: "h-3 w-3",
  },
} as const;

export function ContactScoreCircle({
  tier,
  score,
  size = "sm",
  className,
}: {
  tier: ContactTier;
  score: number;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const { label, Icon } = TIER_STYLES[tier];
  const sizeClass = SIZES[size];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label} prospect, score ${score} — how heat is scored`}
          className={cn(
            "flex shrink-0 flex-col items-center gap-1 rounded-lg transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
            className,
          )}
        >
          <span
            className={cn(
              "flex items-center justify-center rounded-full border-[3px] bg-card font-extrabold leading-none tabular-nums",
              CIRCLE_STYLES[tier],
              sizeClass.circle,
            )}
          >
            {score}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 font-bold uppercase leading-none tracking-wide",
              LABEL_STYLES[tier],
              sizeClass.label,
            )}
          >
            <Icon
              className={cn("shrink-0", sizeClass.icon)}
              aria-hidden="true"
            />
            {label}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <ContactScoreExplainer tier={tier} score={score} />
      </PopoverContent>
    </Popover>
  );
}
