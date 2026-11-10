import { Button } from "@/components/ui/button";
import { Check, Copy, X } from "lucide-react";
import { MAX_BUNDLE_VIDEOS } from "@/hooks/useBundleSelection";

// Floating footer bar shown while an admin is in the bundle flow. It has three
// phases:
//
//  - "prompt": after the first Copy Page click. Asks "Would you like to choose
//    more videos?" with Yes / No. No → acknowledge the single link, then
//    auto-dismiss. Yes → enter build mode.
//  - "build": shows the current selection count and a Copy Bundle Link button
//    to finalize a /b/<token> multi-video page. Tapping Copy Page on more cards
//    adds them here (up to MAX_BUNDLE_VIDEOS).
//  - "acknowledged": a brief confirmation (single link or bundle link copied)
//    shown for 3 seconds before the bar dismisses itself.
//
// The bar is taller than the old version and solid blue (bg-primary) with
// light-grey/white text for high visibility.
export const BundleSelectionBar = ({
  phase,
  selectedCount,
  copying,
  ackMessage,
  onAccept,
  onDecline,
  onExit,
  onCopy,
}: {
  phase: "prompt" | "build" | "acknowledged";
  selectedCount: number;
  copying: boolean;
  ackMessage?: string | null;
  onAccept: () => void;
  onDecline: () => void;
  onExit: () => void;
  onCopy: () => void;
}) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-primary text-primary-foreground shadow-2xl">
      <div className="container mx-auto px-4 py-6">
        {phase === "prompt" ? (
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:justify-between">
            <p className="text-center text-lg font-semibold leading-snug text-primary-foreground sm:text-left">
              Would you like to choose more videos for your shareable page?
            </p>
            <div className="flex items-center gap-3">
              <Button
                size="lg"
                variant="secondary"
                className="rounded-full px-8 text-base font-semibold text-primary hover:bg-white/90"
                onClick={onAccept}
              >
                Yes
              </Button>
              <Button
                size="lg"
                variant="secondary"
                className="rounded-full px-8 text-base font-semibold text-primary hover:bg-white/90"
                onClick={onDecline}
              >
                No
              </Button>
            </div>
          </div>
        ) : phase === "acknowledged" ? (
          <div className="flex items-center justify-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-foreground/15 text-primary-foreground">
              <Check className="h-5 w-5" />
            </span>
            <p className="text-center text-lg font-semibold leading-snug text-primary-foreground">
              {ackMessage || "Link copied."}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={onExit}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-foreground/15 text-primary-foreground transition-colors hover:bg-primary-foreground/25"
                aria-label="Cancel bundle"
              >
                <X className="h-5 w-5" />
              </button>
              <span className="text-base font-medium text-primary-foreground">
                {selectedCount === 0
                  ? "Tap Copy Page on videos to add"
                  : `${selectedCount}/${MAX_BUNDLE_VIDEOS} videos selected`}
              </span>
            </div>
            <Button
              size="lg"
              variant="secondary"
              className="rounded-full px-8 text-base font-semibold text-primary hover:bg-white/90"
              disabled={selectedCount === 0 || copying}
              onClick={onCopy}
            >
              <Copy className="mr-2 h-4 w-4" />
              {copying
                ? "Creating…"
                : `Copy Bundle Link${selectedCount > 0 ? ` (${selectedCount})` : ""}`}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
