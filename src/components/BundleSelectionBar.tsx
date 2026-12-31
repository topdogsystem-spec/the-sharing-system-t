import { Button } from "@/components/ui/button";
import { Check, Copy, X } from "lucide-react";
import { MAX_BUNDLE_ITEMS } from "@/lib/library-pages";

// The bundle message is stored on the share link's `title` column, which the
// server validates at 200 characters — so the counter here uses the same cap.
export const BUNDLE_MESSAGE_LIMIT = 200;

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
//  - "naming": after the link is copied. An optional bundle message (a short
//    note for the prospect) + Share, which opens the share dialog. The
//    recipient's name is asked for once, on that dialog's last screen ("Add
//    this person to your contacts?"), never here.
//  - "acknowledged": a brief confirmation shown for 3 seconds before the bar
//    dismisses itself.
//
// The bar is orange (bg-bundle-bar) with white lettering so the share flow is
// impossible to miss against the blue site chrome. A short "Link copied"
// confirmation appears centered inside the bar itself (see `copiedNotice`)
// rather than as a corner toast, which used to sit on top of the bar's own
// controls.
export const BundleSelectionBar = ({
  phase,
  selectedCount,
  breakdown,
  copying,
  ackMessage,
  copiedNotice,
  pageTitle,
  onPageTitleChange,
  onAccept,
  onDecline,
  onExit,
  onCopy,
  onShare,
}: {
  phase: "prompt" | "build" | "naming" | "acknowledged";
  selectedCount: number;
  /** e.g. "2 videos + 1 page" — what the bundle currently holds. */
  breakdown?: string;
  copying: boolean;
  ackMessage?: string | null;
  /** Short-lived "Link copied" confirmation, centered in the bar. */
  copiedNotice?: string | null;
  pageTitle: string;
  onPageTitleChange: (v: string) => void;
  onAccept: () => void;
  onDecline: () => void;
  onExit: () => void;
  onCopy: () => void;
  /** Opens the share dialog, where the recipient's name is asked for. */
  onShare: () => void;
}) => {
  const remaining = Math.max(0, BUNDLE_MESSAGE_LIMIT - pageTitle.length);
  const nearLimit = remaining <= 20;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-bundle-bar text-bundle-bar-foreground shadow-2xl">
      {/* Centered, click-through confirmation — never blocks the bar's own
          controls, and clears itself after two seconds. */}
      {copiedNotice ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-4">
          <span className="flex items-center gap-2 rounded-full bg-bundle-bar-foreground px-5 py-2 text-sm font-semibold text-bundle-bar shadow-xl">
            <Check className="h-4 w-4" />
            {copiedNotice}
          </span>
        </div>
      ) : null}

      <div className="container mx-auto px-4 py-6">
        {phase === "prompt" ? (
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:justify-between">
            <p className="text-center text-lg font-semibold leading-snug text-bundle-bar-foreground sm:text-left">
              Would you like to choose more videos or pages for your shareable
              page?
            </p>
            <div className="flex items-center gap-3">
              <Button
                size="lg"
                variant="secondary"
                className="rounded-full px-8 text-base font-semibold text-bundle-bar hover:bg-white/90"
                onClick={onAccept}
              >
                Yes
              </Button>
              <Button
                size="lg"
                variant="secondary"
                className="rounded-full px-8 text-base font-semibold text-bundle-bar hover:bg-white/90"
                onClick={onDecline}
              >
                No
              </Button>
            </div>
          </div>
        ) : phase === "acknowledged" ? (
          <div className="flex items-center justify-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-bundle-bar-foreground/15 text-bundle-bar-foreground">
              <Check className="h-5 w-5" />
            </span>
            <p className="text-center text-lg font-semibold leading-snug text-bundle-bar-foreground">
              {ackMessage || "Link copied."}
            </p>
          </div>
        ) : phase === "naming" ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <label
                htmlFor="bundle-message"
                className="text-lg font-semibold leading-snug text-bundle-bar-foreground"
              >
                Bundle Message
              </label>
              <span className="text-sm font-normal text-bundle-bar-foreground/85">
                A short message for your prospect
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="relative min-w-0 flex-1">
                <textarea
                  id="bundle-message"
                  value={pageTitle}
                  onChange={(e) => onPageTitleChange(e.target.value)}
                  placeholder="e.g. Here are the videos and calculator I mentioned — take a look when you have a minute."
                  maxLength={BUNDLE_MESSAGE_LIMIT}
                  rows={3}
                  className="min-h-[88px] w-full resize-none rounded-2xl border-0 bg-white px-4 py-3 pb-8 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-bundle-bar-foreground/40"
                />
                <span
                  className={`pointer-events-none absolute bottom-2.5 right-4 text-xs font-medium ${
                    nearLimit ? "text-destructive" : "text-muted-foreground"
                  }`}
                >
                  {remaining} characters left
                </span>
              </div>
              <Button
                size="lg"
                variant="secondary"
                className="shrink-0 rounded-full px-8 text-base font-semibold text-bundle-bar hover:bg-white/90"
                onClick={onShare}
              >
                Share
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={onExit}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-bundle-bar-foreground/15 text-bundle-bar-foreground transition-colors hover:bg-bundle-bar-foreground/25"
                aria-label="Cancel bundle"
              >
                <X className="h-5 w-5" />
              </button>
              <span className="text-base font-medium text-bundle-bar-foreground">
                {selectedCount === 0
                  ? "Tap Sharing Plus Link on videos or pages to add"
                  : `${breakdown || `${selectedCount} items`} selected — ${selectedCount}/${MAX_BUNDLE_ITEMS}`}
              </span>
            </div>
            <Button
              size="lg"
              variant="secondary"
              className="rounded-full px-8 text-base font-semibold text-bundle-bar hover:bg-white/90"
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
