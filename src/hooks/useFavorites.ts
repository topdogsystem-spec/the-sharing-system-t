import { useState, useEffect, useCallback } from "react";
import type { VideoItem } from "@/components/videoCategories";

const STORAGE_KEY = "sharing-system-favorites";

// Favorites are keyed by `${categoryBadge}::${videoId}` so the same video
// in multiple categories is tracked independently.
const makeKey = (categoryBadge: string, videoId: string) =>
  `${categoryBadge}::${videoId}`;

type StoredFavorite = {
  key: string;
  categoryBadge: string;
  video: VideoItem;
};

function loadFavorites(): StoredFavorite[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const useFavorites = () => {
  const [favorites, setFavorites] = useState<StoredFavorite[]>([]);

  useEffect(() => {
    setFavorites(loadFavorites());
  }, []);

  const persist = useCallback((next: StoredFavorite[]) => {
    setFavorites(next);
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const isFavorite = useCallback(
    (categoryBadge: string, videoId: string) =>
      favorites.some((f) => f.key === makeKey(categoryBadge, videoId)),
    [favorites],
  );

  const toggleFavorite = useCallback(
    (categoryBadge: string, video: VideoItem) => {
      const key = makeKey(categoryBadge, video.id);
      const exists = favorites.some((f) => f.key === key);
      const next = exists
        ? favorites.filter((f) => f.key !== key)
        : [...favorites, { key, categoryBadge, video }];
      persist(next);
    },
    [favorites, persist],
  );

  return { favorites, isFavorite, toggleFavorite };
};
