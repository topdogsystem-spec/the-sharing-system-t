-- Per-user "watched" markers. Each row records that a user has watched a
-- given YouTube video (so the Watched checkbox can be pre-checked across
-- sessions and categories). Keyed by user_id + video_id only.
CREATE TABLE public.watched_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id text NOT NULL,
  video_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, video_id)
);

-- Grants: only authenticated users (their own rows via RLS); service_role for admin.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.watched_videos TO authenticated;
GRANT ALL ON public.watched_videos TO service_role;

ALTER TABLE public.watched_videos ENABLE ROW LEVEL SECURITY;

-- Owners can read their own watched markers
CREATE POLICY "Users read own watched videos"
  ON public.watched_videos FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Owners can insert their own watched markers
CREATE POLICY "Users insert own watched videos"
  ON public.watched_videos FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Owners can delete their own watched markers
CREATE POLICY "Users delete own watched videos"
  ON public.watched_videos FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Owners can update their own watched markers
CREATE POLICY "Users update own watched videos"
  ON public.watched_videos FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);