// The prospect heat circle: the score number inside a tier-colored circle with
// the tier word underneath (HOT / WARM / COOL / COLD). It replaces the old
// initials avatar and the temperature pill — one chip now carries both the
// ranking number and the temperature.
//
// A contact with a recorded purchase is a CLIENT: the temperature is retired,
// the circle turns green and holds a client badge icon instead of a score.
//
// Clicking it opens the same heat explainer the pill used to.
//
// On phones the explainer opens as a bottom sheet instead of a popover: the card
// is taller than a phone screen, and a popover anchored to a circle near the top
// of the page gets pushed off-screen where it can't be scrolled. The sheet is
// capped to the viewport and scrolls, so the whole card is always reachable.
//
// Tier styling stays on design tokens (see src/styles.css): every circle is a
// white disc with a thick ring and a number in that tier's own temperature
// color — bright red for hot, light red for warm, blue for cool, grey for cold,
// green for a client. No hardcoded colors.

import { cn } from "@/lib/utils";
import type { ContactBadgeTier } from "@/lib/contact-types";
import { useIsStackedLayout } from "@/hooks/useIsStackedLayout";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { ContactScoreExplainer, TIER_STYLES } from "./ContactScoreExplainer";

// Ring + number share the tier's temperature color; the disc itself stays white
// (bg-card) so the ring and the score carry the temperature.
const CIRCLE_STYLES: Record<ContactBadgeTier, string> = {
  hot: "border-prospect-hot text-prospect-hot",
  warm: "border-prospect-warm-circle text-prospect-warm-circle",
  cool: "border-primary text-primary",
  cold: "border-muted-foreground text-muted-foreground",
  client: "border-prospect-client text-prospect-client",
  rep: "border-prospect-rep text-prospect-rep",
};

// The tier word + icon under the circle use the same temperature color as the
// ring and the score, so WARM reads as one light-red unit.
const LABEL_STYLES: Record<ContactBadgeTier, string> = {
  hot: "text-prospect-hot-label",
  warm: "text-prospect-warm-circle",
  cool: "text-muted-foreground",
  cold: "text-muted-foreground",
  client: "text-prospect-client",
  rep: "text-prospect-rep",
};

const SIZES = {
  sm: {
    circle: "h-9 w-9 text-[13px]",
    label: "text-[9px]",
    icon: "h-2.5 w-2.5",
    circleIcon: "h-4 w-4",
  },
  md: {
    circle: "h-11 w-11 text-base",
    label: "text-[10px]",
    icon: "h-3 w-3",
    circleIcon: "h-5 w-5",
  },
} as const;

export function ContactScoreCircle({
  tier,
  score,
  size = "sm",
  className,
}: {
  tier: ContactBadgeTier;
  score: number;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const { label, Icon } = TIER_STYLES[tier];
  const sizeClass = SIZES[size];
  const stacked = useIsStackedLayout();
  // A client or a field rep has no temperature: the circle holds their badge
  // icon instead of a score, so the word below needs no second icon.
  const isStatus = tier === "client" || tier === "rep";

  const trigger = (
    <button
      type="button"
      aria-label={
        isStatus
          ? `${label} — how heat is scored`
          : `${label} prospect, score ${score} — how heat is scored`
      }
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
        {isStatus ? (
          <Icon
            className={cn("shrink-0", sizeClass.circleIcon)}
            aria-hidden="true"
          />
        ) : (
          score
        )}
      </span>
      <span
        className={cn(
          "inline-flex items-center gap-1 font-bold uppercase leading-none tracking-wide",
          LABEL_STYLES[tier],
          sizeClass.label,
        )}
      >
        {!isStatus && (
          <Icon className={cn("shrink-0", sizeClass.icon)} aria-hidden="true" />
        )}
        {label}
      </span>
    </button>
  );

  // Phones: a bottom sheet that fits the screen and scrolls.
  if (stacked) {
    return (
      <Drawer shouldScaleBackground={false}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent className="max-h-[85vh]">
          <DrawerTitle className="sr-only">How heat is scored</DrawerTitle>
          <div className="overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))]">
            <ContactScoreExplainer tier={tier} score={score} />
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="max-h-[var(--radix-popover-content-available-height)] w-72 overflow-y-auto p-0"
      >
        <ContactScoreExplainer tier={tier} score={score} />
      </PopoverContent>
    </Popover>
  );
}
