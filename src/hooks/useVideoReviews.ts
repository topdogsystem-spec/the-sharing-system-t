import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

// One row per member per YouTube video.
export type VideoReview = {
  id: string;
  user_id: string;
  youtube_id: string;
  rating: number;
  review: string | null;
  reviewer_name: string;
  created_at: string;
  updated_at: string;
};

// Aggregate for a single video.
export type VideoRatingSummary = {
  average: number;
  count: number;
};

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

const toReview = (r: DbRow): VideoReview => ({ ...r });

/**
 * Loads all reviews for a given YouTube video id and exposes the current
 * signed-in member's own review (if any), plus a submit/delete handler.
 * Reviews are keyed by the stable YouTube id so they survive
 * re-categorizing/reordering of the library.
 */
export const useVideoReviews = (youtubeId: string) => {
  const [reviews, setReviews] = useState<VideoReview[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      setUserId(user?.id ?? null);
      const { data, error } = await supabase
        .from("video_reviews")
        .select(
          "id, user_id, youtube_id, rating, review, reviewer_name, created_at, updated_at",
        )
        .eq("youtube_id", youtubeId)
        .order("created_at", { ascending: false });
      if (!active) return;
      if (!error && data) {
        setReviews((data as DbRow[]).map(toReview));
      }
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, [youtubeId]);

  const summary: VideoRatingSummary = {
    average: reviews.length
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0,
    count: reviews.length,
  };

  const myReview = userId
    ? (reviews.find((r) => r.user_id === userId) ?? null)
    : null;

  const submitReview = useCallback(
    async (rating: number, review: string) => {
      if (!userId) return { error: "Not signed in" };
      const trimmed = review.trim();
      const payload = {
        user_id: userId,
        youtube_id: youtubeId,
        rating,
        review: trimmed ? trimmed : null,
      };

      if (myReview) {
        // Update existing row.
        const { data, error } = await supabase
          .from("video_reviews")
          .update({ rating, review: payload.review })
          .eq("id", myReview.id)
          .select(
            "id, user_id, youtube_id, rating, review, reviewer_name, created_at, updated_at",
          )
          .single();
        if (error) return { error: error.message };
        setReviews((prev) =>
          prev.map((r) =>
            r.id === (data as DbRow).id ? toReview(data as DbRow) : r,
          ),
        );
        return { error: null };
      }

      // Insert a new row. reviewer_name is filled by the DB default; we set
      // it here from the profile if available so the review list shows a name.
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name")
        .eq("id", userId)
        .maybeSingle();

      const insertPayload = {
        ...payload,
        reviewer_name: profile?.first_name?.trim() || "Member",
      };

      const { data, error } = await supabase
        .from("video_reviews")
        .insert(insertPayload)
        .select(
          "id, user_id, youtube_id, rating, review, reviewer_name, created_at, updated_at",
        )
        .single();
      if (error) return { error: error.message };
      setReviews((prev) => [toReview(data as DbRow), ...prev]);
      return { error: null };
    },
    [myReview, userId, youtubeId],
  );

  const deleteReview = useCallback(async () => {
    if (!myReview) return { error: "No review to delete" };
    const { error } = await supabase
      .from("video_reviews")
      .delete()
      .eq("id", myReview.id);
    if (error) return { error: error.message };
    setReviews((prev) => prev.filter((r) => r.id !== myReview.id));
    return { error: null };
  }, [myReview]);

  return {
    reviews,
    summary,
    myReview,
    submitReview,
    deleteReview,
    loaded,
    userId,
  };
};
