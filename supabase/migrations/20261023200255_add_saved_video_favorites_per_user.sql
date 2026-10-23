-- Per-user saved video favorites. Each row stores the YouTube video id,
-- its display name, the category badge it was saved from, and the owner.
CREATE TABLE public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id text NOT NULL,
  video_name text,
  category_badge text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, video_id, category_badge)
);

-- Grants: only authenticated users (their own rows via RLS); service_role for admin.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

-- Owners can read their own favorites
CREATE POLICY "Users read own favorites"
  ON public.favorites FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Owners can insert their own favorites
CREATE POLICY "Users insert own favorites"
  ON public.favorites FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Owners can delete their own favorites
CREATE POLICY "Users delete own favorites"
  ON public.favorites FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Owners can update their own favorites
CREATE POLICY "Users update own favorites"
  ON public.favorites FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);