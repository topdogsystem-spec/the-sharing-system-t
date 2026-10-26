import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { VideoReview, VideoRatingSummary } from "./useVideoReviews";

type DbRow = {
  id: string;
  user_id: string;
  youtube_id: string;
  rating: number;
  review: string | null;
  reviewer_name: string;
  created_at: string;
  updated_at: string;
};

/**
 * Loads every review in one query and indexes them by YouTube id so each
 * video card can show an aggregate badge without a per-card DB call.
 * Exposes `refetch` to refresh badges after a member submits/edits/deletes
 * a review inside a card's dialog.
 */
export const useAllVideoReviews = () => {
  const [byVideo, setByVideo] = useState<Record<string, VideoReview[]>>({});
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setUserId(user?.id ?? null);
    const { data, error } = await supabase
      .from("video_reviews")
      .select(
        "id, user_id, youtube_id, rating, review, reviewer_name, created_at, updated_at",
      );
    if (!error && data) {
      const map: Record<string, VideoReview[]> = {};
      for (const row of data as DbRow[]) {
        (map[row.youtube_id] ??= []).unshift(row);
      }
      setByVideo(map);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const summaryFor = useCallback(
    (youtubeId: string): VideoRatingSummary => {
      const list = byVideo[youtubeId] ?? [];
      return {
        average: list.length
          ? list.reduce((s, r) => s + r.rating, 0) / list.length
          : 0,
        count: list.length,
      };
    },
    [byVideo],
  );

  return { summaryFor, refetch: fetchAll, loaded };
};
