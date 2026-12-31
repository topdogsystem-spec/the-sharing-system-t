import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { categories, findVideoNum } from "@/components/videoCategories";
import type { Category, VideoItem } from "@/components/videoCategories";
import type { StoredFavorite } from "@/hooks/useFavorites";
import { useDefaultLibraryCategory } from "@/hooks/useDefaultLibraryCategory";
import {
  ALL_VIDEOS_CATEGORY,
  FAVORITES_CATEGORY,
  resolveDefaultCategory,
} from "@/lib/library-categories";

export type FlatVideo = VideoItem & { categoryBadge: string };

/**
 * Owns the library's category selection: the active category, the pseudo
 * categories (All Videos / Favorites), and applying the member's saved default
 * category once their profile setting and favorites have loaded.
 */
export const useLibraryCategorySelection = ({
  favorites,
  favoritesLoaded,
  isAdmin,
}: {
  favorites: StoredFavorite[];
  favoritesLoaded: boolean;
  isAdmin: boolean;
}) => {
  const {
    savedDefault,
    loaded: defaultLoaded,
    saveDefault,
  } = useDefaultLibraryCategory();

  const [activeCategory, setActiveCategory] = useState("Furry Fans");
  const [defaultNote, setDefaultNote] = useState<string | null>(null);
  const defaultAppliedRef = useRef(false);

  const isFavoritesCategory = activeCategory === FAVORITES_CATEGORY;
  const isAllVideosCategory = activeCategory === ALL_VIDEOS_CATEGORY;

  const favoritesCategory = useMemo<Category>(
    () => ({
      badge: FAVORITES_CATEGORY,
      videos: favorites.map((f) => ({
        ...f.video,
        // Favorites are stored without their library number, so resolve it from
        // the category the video was saved from — otherwise the card loses its
        // number the moment it lands in Favorites.
        num: f.video.num ?? findVideoNum(f.categoryBadge, f.video.id),
        categoryBadge: f.categoryBadge,
      })),
    }),
    [favorites],
  );

  // Every video in the library — main lists plus sub-categories, de-duplicated
  // by library number — for the All Videos view.
  const allLibraryVideos = useMemo<FlatVideo[]>(() => {
    const seen = new Set<number>();
    const out: FlatVideo[] = [];
    for (const c of categories) {
      if (c.badge === "Testing" && !isAdmin) continue;
      const push = (v: VideoItem) => {
        if (v.special) return;
        if (v.num != null) {
          if (seen.has(v.num)) return;
          seen.add(v.num);
        }
        out.push({ ...v, categoryBadge: c.badge });
      };
      for (const v of c.videos) push(v);
      for (const sub of c.subCategories ?? []) {
        for (const v of sub.videos) push(v);
      }
    }
    return out;
  }, [isAdmin]);

  const allVideosCategory = useMemo<Category>(
    () => ({ badge: ALL_VIDEOS_CATEGORY, videos: allLibraryVideos }),
    [allLibraryVideos],
  );

  const availableCategoryBadges = useMemo(
    () =>
      categories
        .filter((c) => c.badge !== "Testing" || isAdmin)
        .map((c) => c.badge),
    [isAdmin],
  );

  const activeCategoryData: Category = isAllVideosCategory
    ? allVideosCategory
    : isFavoritesCategory
      ? favoritesCategory
      : categories.find((c) => c.badge === activeCategory) || categories[0];

  useEffect(() => {
    if (defaultAppliedRef.current) return;
    if (!defaultLoaded || !favoritesLoaded) return;
    defaultAppliedRef.current = true;
    const resolved = resolveDefaultCategory({
      savedDefault,
      favoritesCount: favorites.length,
      availableCategories: availableCategoryBadges,
    });
    if (!resolved) return;
    setActiveCategory(resolved.category);
    setDefaultNote(resolved.note);
  }, [
    defaultLoaded,
    favoritesLoaded,
    savedDefault,
    favorites.length,
    availableCategoryBadges,
  ]);

  const selectCategory = useCallback((badge: string) => {
    setActiveCategory(badge);
    setDefaultNote(null);
  }, []);

  return {
    activeCategory,
    activeCategoryData,
    availableCategoryBadges,
    isFavoritesCategory,
    isAllVideosCategory,
    savedDefault,
    saveDefault,
    defaultNote,
    selectCategory,
  };
};
