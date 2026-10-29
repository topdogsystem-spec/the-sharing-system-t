-- Track every Copy Link button click per member per video.
CREATE TABLE IF NOT EXISTS public.copy_link_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  youtube_id text NOT NULL,
  video_name text,
  category_badge text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

-- Grants (Data API grants no defaults on public).
GRANT SELECT, INSERT, UPDATE, DELETE ON public.copy_link_clicks TO authenticated;
GRANT ALL ON public.copy_link_clicks TO service_role;

-- RLS: members only see/insert their own click events.
ALTER TABLE public.copy_link_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own copy link clicks"
  ON public.copy_link_clicks
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own copy link clicks"
  ON public.copy_link_clicks
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Helpful for admin ordering / filtering.
CREATE INDEX IF NOT EXISTS copy_link_clicks_youtube_id_idx
  ON public.copy_link_clicks (youtube_id);