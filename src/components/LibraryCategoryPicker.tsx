import { useState } from "react";
import { Heart, LayoutGrid, Star } from "lucide-react";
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
 * always-visible "Set default" control that remembers which category a
 * member's library opens on.
 *
 * The default control sits beside the dropdown (not inside its scrolling list)
 * so it stays in view and reads as a deliberate choice.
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
  const [saving, setSaving] = useState(false);

  const ids = categoryVideoIds(activeCategoryData);
  const total = ids.size;
  const done = [...ids].filter((id) => watched.has(id)).length;
  const isDefault = savedDefault === activeCategory;

  const toggleDefault = async () => {
    if (saving) return;
    setSaving(true);
    const ok = await onSaveDefault(isDefault ? null : activeCategory);
    setSaving(false);
    toast({
      title: ok
        ? isDefault
          ? "Default cleared"
          : `“${activeCategory}” is now your default`
        : "Couldn't save your default",
      description: ok
        ? isDefault
          ? "Your library will open on the first category."
          : "Your library will open here next time you visit."
        : "Please try again.",
    });
  };

  return (
    <div className="order-3 flex flex-col gap-1 sm:order-1 sm:w-80">
      <div className="flex items-center gap-1.5">
        <Select value={activeCategory} onValueChange={onCategoryChange}>
          <SelectTrigger
            aria-label="Choose a category"
            className="h-9 flex-1 rounded-full border-input bg-background px-4 text-sm font-medium text-primary focus:ring-primary/40"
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
          </SelectContent>
        </Select>

        {/* Always visible — acts on the category currently in the dropdown. */}
        <button
          type="button"
          onClick={toggleDefault}
          disabled={saving}
          aria-pressed={isDefault}
          aria-label={
            isDefault
              ? `Clear default category (currently “${activeCategory}”)`
              : `Set “${activeCategory}” as your default category`
          }
          title={
            isDefault
              ? `“${activeCategory}” is your default — click to clear`
              : `Make “${activeCategory}” the category your library opens on`
          }
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-colors disabled:opacity-60 ${
            isDefault
              ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
              : "border-input bg-background text-primary hover:bg-primary/10"
          }`}
        >
          <Star
            className={`h-3.5 w-3.5 ${isDefault ? "fill-current" : ""}`}
            aria-hidden="true"
          />
          {isDefault ? "Default" : "Set as default"}
        </button>
      </div>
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
