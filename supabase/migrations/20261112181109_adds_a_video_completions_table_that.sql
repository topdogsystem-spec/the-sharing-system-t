-- Video completion tracking: records when a signed-in member watches a
-- video through to the end on the home carousel. Mirrors video_views but
-- captures watch_pct (1.0 = played to completion).
CREATE TABLE public.video_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  youtube_id text NOT NULL,
  video_name text,
  category_badge text,
  watch_pct numeric NOT NULL DEFAULT 1.0,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS video_completions_user_idx
  ON public.video_completions (user_id, occurred_at);
CREATE INDEX IF NOT EXISTS video_completions_youtube_idx
  ON public.video_completions (youtube_id);

GRANT SELECT, INSERT ON public.video_completions TO authenticated;
GRANT ALL ON public.video_completions TO service_role;
ALTER TABLE public.video_completions ENABLE ROW LEVEL SECURITY;

-- Members insert their own completion events.
CREATE POLICY "Members insert own video completion"
  ON public.video_completions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Only admins read all completion events (analytics).
CREATE POLICY "Admins read all video completions"
  ON public.video_completions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------------------
-- Extend share_page_events to record video completions on the public share
-- pages (/v/<id>, /b/<token>), attributed to the sharing rep via their token.
ALTER TABLE public.share_page_events
  DROP CONSTRAINT IF EXISTS share_page_events_event_type_check;
ALTER TABLE public.share_page_events
  ADD CONSTRAINT share_page_events_event_type_check
  CHECK (event_type IN ('view', 'buy_click', 'completion'));

ALTER TABLE public.share_page_events
  ADD COLUMN IF NOT EXISTS watch_pct numeric;