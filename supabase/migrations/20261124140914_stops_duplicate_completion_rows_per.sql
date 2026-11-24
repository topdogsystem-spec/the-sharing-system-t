-- Enforce one completion row per member per video at the database level.
-- (Duplicates already removed by the previous migration; this keeps it that way.)
CREATE UNIQUE INDEX IF NOT EXISTS video_completions_user_video_uniq
  ON public.video_completions (user_id, youtube_id);