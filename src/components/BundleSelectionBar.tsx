import { Button } from "@/components/ui/button";
import { Check, Copy, X } from "lucide-react";
import { MAX_BUNDLE_ITEMS } from "@/lib/library-pages";

// Floating footer bar shown while a rep is in the bundle flow. It has four
// phases:
//
//  - "prompt": after the first Sharing Plus Link click. Asks "Would you like to
//    choose more videos or pages?" with Yes / No. No → enter naming. Yes →
//    enter build mode.
//  - "build": shows the current selection and a Copy Bundle Link button to
//    finalize a /b/<token> page. Tapping Sharing Plus Link on more cards adds
//    them here (up to MAX_BUNDLE_ITEMS, videos and pages combined). After copy
//    → naming.
//  - "naming": after the link is copied. Asks "Who are you sharing this with?"
//    with an optional name input + Save / Skip. Save tags the token with the
//    name (so the rep dashboard shows per-contact engagement). Skip just
//    acknowledges.
//  - "acknowledged": a brief confirmation shown for 3 seconds before the bar
//    dismisses itself.
//
// The bar is taller than the old version and solid blue (bg-primary) with
// light-grey/white text for high visibility.
export const BundleSelectionBar = ({
  phase,
  selectedCount,
  breakdown,
  copying,
  ackMessage,
  recipientName,
  onRecipientNameChange,
  pageTitle,
  onPageTitleChange,
  onAccept,
  onDecline,
  onExit,
  onCopy,
  onSubmitName,
  onSkipName,
}: {
  phase: "prompt" | "build" | "naming" | "acknowledged";
  selectedCount: number;
  /** e.g. "2 videos + 1 page" — what the bundle currently holds. */
  breakdown?: string;
  copying: boolean;
  ackMessage?: string | null;
  recipientName: string;
  onRecipientNameChange: (v: string) => void;
  pageTitle: string;
  onPageTitleChange: (v: string) => void;
  onAccept: () => void;
  onDecline: () => void;
  onExit: () => void;
  onCopy: () => void;
  onSubmitName: () => void;
  onSkipName: () => void;
}) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-primary text-primary-foreground shadow-2xl">
      <div className="container mx-auto px-4 py-6">
        {phase === "prompt" ? (
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:justify-between">
            <p className="text-center text-lg font-semibold leading-snug text-primary-foreground sm:text-left">
              Would you like to choose more videos or pages for your shareable
              page?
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
        ) : phase === "naming" ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-center text-lg font-semibold leading-snug text-primary-foreground sm:text-left">
                Name this page{" "}
                <span className="font-normal text-primary-foreground/70">
                  (optional)
                </span>
              </p>
              <input
                type="text"
                value={pageTitle}
                onChange={(e) => onPageTitleChange(e.target.value)}
                placeholder="e.g. Plant-Based Protein Info"
                maxLength={200}
                className="min-w-0 flex-1 rounded-full border-0 bg-white px-4 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary-foreground/40 sm:w-72"
              />
            </div>
            <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-center text-base font-medium leading-snug text-primary-foreground/90 sm:text-left">
                Who are you sharing this with?{" "}
                <span className="font-normal text-primary-foreground/60">
                  (optional)
                </span>
              </p>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => onRecipientNameChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      onSubmitName();
                    }
                  }}
                  placeholder="Enter a name…"
                  maxLength={100}
                  className="min-w-0 flex-1 rounded-full border-0 bg-white px-4 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary-foreground/40 sm:w-56"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  className="shrink-0 rounded-full px-5 text-primary hover:bg-white/90"
                  onClick={onSubmitName}
                >
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0 rounded-full px-4 text-primary-foreground hover:bg-primary-foreground/15"
                  onClick={onSkipName}
                >
                  Skip
                </Button>
              </div>
            </div>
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
                  ? "Tap Sharing Plus Link on videos or pages to add"
                  : `${breakdown || `${selectedCount} items`} selected — ${selectedCount}/${MAX_BUNDLE_ITEMS}`}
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
