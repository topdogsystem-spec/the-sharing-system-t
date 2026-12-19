import { useState } from "react";
import { Heart, LayoutGrid } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Category } from "@/components/videoCategories";
import {
  ALL_VIDEOS_CATEGORY,
  FAVORITES_CATEGORY,
  categoryVideoIds,
} from "@/lib/library-categories";
import { useToast } from "@/hooks/use-toast";

type Props = {
  activeCategory: string;
  activeCategoryData: Category;
  availableCategoryBadges: string[];
  savedDefault: string | null;
  defaultNote: string | null;
  isFavoritesCategory: boolean;
  watched: Set<string>;
  onCategoryChange: (badge: string) => void;
  onSaveDefault: (category: string | null) => Promise<boolean>;
};

const DefaultBadge = () => (
  <span className="ml-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-primary">
    Default
  </span>
);

/**
 * The library's category dropdown, the watched progress under it, and the
 * "Set as default" toggle that remembers which category a member's library
 * opens on.
 */
export const LibraryCategoryPicker = ({
  activeCategory,
  activeCategoryData,
  availableCategoryBadges,
  savedDefault,
  defaultNote,
  isFavoritesCategory,
  watched,
  onCategoryChange,
  onSaveDefault,
}: Props) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const ids = categoryVideoIds(activeCategoryData);
  const total = ids.size;
  const done = [...ids].filter((id) => watched.has(id)).length;
  const isDefault = savedDefault === activeCategory;

  const handleSave = async () => {
    const ok = await onSaveDefault(activeCategory);
    setOpen(false);
    toast({
      title: ok ? `“${activeCategory}” is now your default` : "Couldn't save",
      description: ok
        ? "Your library will open here next time."
        : "Please try again.",
    });
  };

  const handleClear = async () => {
    const ok = await onSaveDefault(null);
    setOpen(false);
    toast({
      title: ok ? "Default cleared" : "Couldn't save",
      description: ok
        ? "The library will open on the first category."
        : "Please try again.",
    });
  };

  return (
    <div className="order-3 flex flex-col gap-1 sm:order-1 sm:w-56">
      <Select
        value={activeCategory}
        onValueChange={onCategoryChange}
        open={open}
        onOpenChange={setOpen}
      >
        <SelectTrigger
          aria-label="Choose a category"
          className="h-9 rounded-full border-input bg-background px-4 text-sm font-medium text-primary focus:ring-primary/40"
        >
          <SelectValue placeholder="Choose a category" />
        </SelectTrigger>
        <SelectContent className="max-h-80">
          <SelectItem value={ALL_VIDEOS_CATEGORY}>
            <span className="flex items-center gap-1.5">
              <LayoutGrid className="h-3.5 w-3.5 text-primary" />
              {ALL_VIDEOS_CATEGORY}
              {savedDefault === ALL_VIDEOS_CATEGORY && <DefaultBadge />}
            </span>
          </SelectItem>
          <SelectSeparator />
          {availableCategoryBadges.map((badge) => (
            <SelectItem key={badge} value={badge}>
              <span className="flex items-center gap-1.5">
                {badge}
                {savedDefault === badge && <DefaultBadge />}
              </span>
            </SelectItem>
          ))}
          <SelectSeparator />
          <SelectItem value={FAVORITES_CATEGORY}>
            <span className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 text-youtube" />
              {FAVORITES_CATEGORY}
              {savedDefault === FAVORITES_CATEGORY && <DefaultBadge />}
            </span>
          </SelectItem>
          {/* Toggle acts on the category currently shown in the trigger. */}
          <SelectSeparator />
          <div
            className="px-2 py-1.5"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {isDefault ? (
              <button
                type="button"
                onClick={handleClear}
                className="w-full text-left text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Clear default
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                className="w-full text-left text-[11px] font-semibold text-primary transition-colors hover:underline"
              >
                Set as default
              </button>
            )}
          </div>
        </SelectContent>
      </Select>
      {!isFavoritesCategory && (
        <span className="px-1 text-center text-[11px] leading-tight text-muted-foreground">
          {done === total ? (
            <span className="font-medium text-primary">
              All {total} watched
            </span>
          ) : (
            <>
              {done} of {total} watched
            </>
          )}
        </span>
      )}
      {defaultNote && (
        <span className="px-1 text-center text-[10px] leading-tight text-muted-foreground">
          {defaultNote}
        </span>
      )}
    </div>
  );
};
