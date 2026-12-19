/**
 * Pseudo-categories that are selectable in the library's category dropdown
 * alongside the real video categories, and the logic that decides which
 * category a member's library opens on.
 */
import type { Category } from "@/components/videoCategories";

/** Every video in the library, shown as a wrapped grid rather than a carousel. */
export const ALL_VIDEOS_CATEGORY = "All Videos";

/** The member's own saved videos. */
export const FAVORITES_CATEGORY = "Favorites";

/** Distinct YouTube ids shown for a category (main list + all subcategories). */
export const categoryVideoIds = (c: Category): Set<string> => {
  const ids = new Set<string>();
  for (const v of c.videos) if (!v.special) ids.add(v.id);
  for (const sub of c.subCategories ?? []) {
    for (const v of sub.videos) if (!v.special) ids.add(v.id);
  }
  return ids;
};

export type DefaultCategoryResolution = {
  /** Category the library should open on. */
  category: string;
  /** Optional one-line explanation shown under the dropdown. */
  note: string | null;
};

/**
 * Decide which category the library opens on for a member's saved default.
 *
 * Returns `null` when the member has no saved default, so callers leave the
 * library on its normal first category. Falls back rather than ever landing a
 * member on an empty view:
 *  - Favorites chosen but empty → All Videos, with a note.
 *  - Category renamed/removed (or hidden from them) → first available category.
 */
export const resolveDefaultCategory = ({
  savedDefault,
  favoritesCount,
  availableCategories,
}: {
  savedDefault: string | null | undefined;
  favoritesCount: number;
  availableCategories: string[];
}): DefaultCategoryResolution | null => {
  if (!savedDefault) return null;

  if (savedDefault === ALL_VIDEOS_CATEGORY) {
    return { category: ALL_VIDEOS_CATEGORY, note: null };
  }

  if (savedDefault === FAVORITES_CATEGORY) {
    return favoritesCount > 0
      ? { category: FAVORITES_CATEGORY, note: null }
      : {
          category: ALL_VIDEOS_CATEGORY,
          note: "No favorites yet — showing all videos.",
        };
  }

  if (availableCategories.includes(savedDefault)) {
    return { category: savedDefault, note: null };
  }

  return {
    category: availableCategories[0] ?? ALL_VIDEOS_CATEGORY,
    note: null,
  };
};
