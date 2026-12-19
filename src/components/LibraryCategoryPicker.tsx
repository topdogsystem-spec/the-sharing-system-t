import { useState } from "react";
import { ChevronDown, Heart } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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

/**
 * The library's category dropdown, the watched progress under it, and the
 * per-category default radios that remember which category a member's library
 * opens on.
 *
 * The default choice lives inside the dropdown as a radio beside each
 * category, under a "Set as Default" heading that stays pinned above the
 * scrolling list. Clicking a category name switches to it; clicking its radio
 * makes it (or, when already chosen, un-makes it) the default.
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
  const [saving, setSaving] = useState(false);

  const ids = categoryVideoIds(activeCategoryData);
  const total = ids.size;
  const done = [...ids].filter((id) => watched.has(id)).length;

  const saveDefault = async (category: string | null) => {
    if (saving) return;
    setSaving(true);
    const ok = await onSaveDefault(category);
    setSaving(false);
    toast({
      title: ok
        ? category
          ? `“${category}” is now your default`
          : "Default cleared"
        : "Couldn't save your default",
      description: ok
        ? category
          ? "Your library will open here next time you visit."
          : "Your library will open on the first category."
        : "Please try again.",
    });
  };

  /** A radio click: choose this category as default, or clear it if already chosen. */
  const toggleDefault = (category: string) => {
    void saveDefault(savedDefault === category ? null : category);
  };

  const chooseCategory = (category: string) => {
    onCategoryChange(category);
    setOpen(false);
  };

  const row = (category: string, withHeart = false) => {
    const isDefault = savedDefault === category;
    const isActive = activeCategory === category;
    return (
      <div
        key={category}
        className={`flex items-center gap-2 rounded-sm px-2 py-1.5 ${
          isActive ? "bg-primary/10" : ""
        }`}
      >
        <button
          type="button"
          role="radio"
          data-category={category}
          aria-checked={isDefault}
          aria-label={
            isDefault
              ? `Clear default category (currently “${category}”)`
              : `Set “${category}” as your default category`
          }
          title={
            isDefault
              ? `“${category}” is your default — click to clear`
              : `Make “${category}” the category your library opens on`
          }
          onClick={() => toggleDefault(category)}
          disabled={saving}
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:opacity-50 ${
            isDefault
              ? "border-primary"
              : "border-muted-foreground/50 hover:border-primary"
          }`}
        >
          {isDefault && <span className="h-2 w-2 rounded-full bg-primary" />}
        </button>
        <button
          type="button"
          onClick={() => chooseCategory(category)}
          className={`flex flex-1 items-center gap-1.5 truncate text-left text-sm transition-colors ${
            isActive
              ? "font-semibold text-primary"
              : "text-foreground hover:text-primary"
          }`}
        >
          {withHeart && <Heart className="h-3.5 w-3.5 shrink-0 text-youtube" />}
          {category}
        </button>
      </div>
    );
  };

  return (
    <div className="order-3 flex flex-col gap-1 sm:order-1 sm:w-80">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Choose a category"
            className="flex h-9 w-full items-center justify-between gap-2 rounded-full border border-input bg-background px-4 text-sm font-medium text-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <span className="flex items-center gap-1.5 truncate">
              {isFavoritesCategory && (
                <Heart className="h-3.5 w-3.5 shrink-0 text-youtube" />
              )}
              {activeCategory}
            </span>
            <ChevronDown
              className="h-4 w-4 shrink-0 opacity-60"
              aria-hidden="true"
            />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[var(--radix-popover-trigger-width)] min-w-56 p-0"
        >
          {/* Heading stays above the scrolling list, where "All Videos" used to sit. */}
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Set as Default
            </span>
            {savedDefault && (
              <button
                type="button"
                onClick={() => void saveDefault(null)}
                disabled={saving}
                className="text-[10px] font-medium text-muted-foreground transition-colors hover:text-primary disabled:opacity-50"
              >
                Clear
              </button>
            )}
          </div>
          <div
            role="radiogroup"
            aria-label="Default category"
            className="max-h-72 overflow-y-auto py-1"
          >
            {row(ALL_VIDEOS_CATEGORY)}
            <div className="my-1 h-px bg-border" aria-hidden="true" />
            {availableCategoryBadges.map((badge) => row(badge))}
            <div className="my-1 h-px bg-border" aria-hidden="true" />
            {row(FAVORITES_CATEGORY, true)}
          </div>
        </PopoverContent>
      </Popover>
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
