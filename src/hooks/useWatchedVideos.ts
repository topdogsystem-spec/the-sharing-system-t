import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

// Per-user "watched" markers. A video is watched regardless of which category
// it was opened from, so the marker is keyed by user_id + video_id only
// (unlike favorites, which are keyed per category placement).

export const useWatchedVideos = () => {
  const [watched, setWatched] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  // Load the signed-in user's watched videos from Cloud on mount.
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
      // Explicitly scope to the signed-in user so the watched set always
      // reflects THIS member's progress (not other users' rows). RLS also
      // enforces this, but the explicit filter guarantees correctness.
      const { data: rows, error } = await supabase
        .from("watched_videos")
        .select("video_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });
      if (!active) return;
      if (!error && rows) {
        setWatched(
          new Set((rows as { video_id: string }[]).map((r) => r.video_id)),
        );
      }
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const isWatched = useCallback(
    (videoId: string) => watched.has(videoId),
    [watched],
  );

  const toggleWatched = useCallback(
    async (videoId: string, videoName?: string) => {
      const exists = watched.has(videoId);

      if (exists) {
        // Optimistically remove, then delete from Cloud.
        setWatched((prev) => {
          const next = new Set(prev);
          next.delete(videoId);
          return next;
        });
        await supabase
          .from("watched_videos")
          .delete()
          .match({ video_id: videoId });
      } else {
        // Optimistically add, then insert into Cloud.
        setWatched((prev) => new Set(prev).add(videoId));
        const { error } = await supabase.from("watched_videos").insert({
          user_id: userId!,
          video_id: videoId,
          video_name: videoName ?? null,
        });
        if (error) {
          // Roll back on failure (e.g. duplicate / network).
          setWatched((prev) => {
            const next = new Set(prev);
            next.delete(videoId);
            return next;
          });
        }
      }
    },
    [watched, userId],
  );

  return { isWatched, toggleWatched, loaded, watched };
};
