import { Flame, Snowflake, Sun, Thermometer } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ContactTier } from "@/lib/contact-types";

// Tier styling stays on design tokens (see src/styles.css): hot is a solid dark
// red chip with white lettering, warm is a pale red chip with red lettering, and
// the two cooler tiers stay neutral. No hardcoded colors.
const TIERS: Record<
  ContactTier,
  { label: string; className: string; Icon: typeof Flame }
> = {
  hot: {
    label: "Hot",
    className:
      "border-prospect-hot-border bg-prospect-hot text-prospect-hot-foreground",
    Icon: Flame,
  },
  warm: {
    label: "Warm",
    className:
      "border-prospect-warm-border bg-prospect-warm text-prospect-warm-foreground",
    Icon: Sun,
  },
  cool: {
    label: "Cool",
    className: "border-border bg-accent text-accent-foreground",
    Icon: Thermometer,
  },
  cold: {
    label: "Cold",
    className: "border-border bg-muted text-muted-foreground",
    Icon: Snowflake,
  },
};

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
  const { label, className: tierClass, Icon } = TIERS[tier];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide",
        tierClass,
        className,
      )}
      title={`${label} prospect${typeof score === "number" ? ` — heat score ${score}/100` : ""}`}
    >
      <Icon className="h-3 w-3" />
      {label}
      {showScore && typeof score === "number" && (
        <span className="tabular-nums opacity-80">{score}</span>
      )}
    </span>
  );
}
