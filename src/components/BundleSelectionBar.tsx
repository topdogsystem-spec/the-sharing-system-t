import { Button } from "@/components/ui/button";

// Floating bar shown at the bottom of the library while an admin is in
// bundle-select mode. Displays the current selection count and the action to
// copy a single share link for the selected videos.
export const BundleSelectionBar = ({
  selectedCount,
  copying,
  onClear,
  onCopy,
}: {
  selectedCount: number;
  copying: boolean;
  onClear: () => void;
  onCopy: () => void;
}) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur-sm shadow-lg">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-foreground">
            {selectedCount === 0
              ? "Tap videos to select"
              : `${selectedCount}/4 selected`}
          </span>
          {selectedCount > 0 && (
            <button
              onClick={onClear}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear
            </button>
          )}
        </div>
        <Button
          size="sm"
          className="rounded-full font-semibold"
          disabled={selectedCount === 0 || copying}
          onClick={onCopy}
        >
          {copying
            ? "Creating…"
            : `Copy Bundle Link${selectedCount > 0 ? ` (${selectedCount})` : ""}`}
        </Button>
      </div>
    </div>
  );
};
