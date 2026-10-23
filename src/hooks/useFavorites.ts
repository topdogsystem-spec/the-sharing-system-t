import { useState, useEffect, useCallback } from "react";
import type { VideoItem } from "@/components/videoCategories";
import { supabase } from "@/integrations/supabase/client";

// Favorites are keyed by `${categoryBadge}::${videoId}` so the same video
// in multiple categories is tracked independently.
const makeKey = (categoryBadge: string, videoId: string) =>
  `${categoryBadge}::${videoId}`;

export type StoredFavorite = {
  key: string;
  categoryBadge: string;
  video: VideoItem;
};

type DbFavorite = {
  id: string;
  video_id: string;
  video_name: string | null;
  category_badge: string;
};

const toStored = (row: DbFavorite): StoredFavorite => ({
  key: makeKey(row.category_badge, row.video_id),
  categoryBadge: row.category_badge,
  video: { id: row.video_id, name: row.video_name ?? undefined },
});

export const useFavorites = () => {
  const [favorites, setFavorites] = useState<StoredFavorite[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  // Load the signed-in user's favorites from Cloud on mount.
  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) {
        setLoaded(true);
        return;
      }
      setUserId(user.id);
      const { data: rows, error } = await supabase
        .from("favorites")
        .select("id, video_id, video_name, category_badge")
        .order("created_at", { ascending: true });
      if (!active) return;
      if (!error && rows) {
        setFavorites((rows as DbFavorite[]).map(toStored));
      }
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const isFavorite = useCallback(
    (categoryBadge: string, videoId: string) =>
      favorites.some((f) => f.key === makeKey(categoryBadge, videoId)),
    [favorites],
  );

  const toggleFavorite = useCallback(
    async (categoryBadge: string, video: VideoItem) => {
      const key = makeKey(categoryBadge, video.id);
      const exists = favorites.some((f) => f.key === key);

      if (exists) {
        // Optimistically remove, then delete from Cloud.
        const next = favorites.filter((f) => f.key !== key);
        setFavorites(next);
        await supabase
          .from("favorites")
          .delete()
          .match({ category_badge: categoryBadge, video_id: video.id });
      } else {
        // Optimistically add, then insert into Cloud.
        const entry: StoredFavorite = { key, categoryBadge, video };
        setFavorites((prev) => [...prev, entry]);
        const { error } = await supabase
          .from("favorites")
          .insert({
            user_id: userId!,
            category_badge: categoryBadge,
            video_id: video.id,
            video_name: video.name ?? null,
          })
          .select("id, video_id, video_name, category_badge")
          .single();
        if (error) {
          // Roll back on failure (e.g. duplicate / network).
          setFavorites((prev) => prev.filter((f) => f.key !== key));
        }
      }
    },
    [favorites],
  );

  return { favorites, isFavorite, toggleFavorite, loaded };
};
