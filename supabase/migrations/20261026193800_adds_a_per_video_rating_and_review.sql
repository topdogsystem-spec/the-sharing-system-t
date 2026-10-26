-- Per-video ratings and reviews from signed-in members. One row per member
-- per YouTube video (keyed by the stable youtube_id so it survives
-- re-categorizing/reordering). All members can read; members manage only
-- their own row. The reviewer's first name is denormalized onto the row so
-- review lists can show a name without widening profile access.
CREATE TABLE public.video_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  youtube_id text NOT NULL,
  rating smallint NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review text CHECK (review IS NULL OR char_length(review) <= 500),
  reviewer_name text NOT NULL DEFAULT 'Member',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, youtube_id)
);

-- Grants: authenticated members manage their own rows (RLS-scoped);
-- service_role for admin.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_reviews TO authenticated;
GRANT ALL ON public.video_reviews TO service_role;

ALTER TABLE public.video_reviews ENABLE ROW LEVEL SECURITY;

-- Any signed-in member can read all reviews (for averages + review lists)
CREATE POLICY "Members read all reviews"
  ON public.video_reviews FOR SELECT TO authenticated
  USING (true);

-- Members can insert their own review
CREATE POLICY "Members insert own review"
  ON public.video_reviews FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Members can update their own review
CREATE POLICY "Members update own review"
  ON public.video_reviews FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Members can delete their own review
CREATE POLICY "Members delete own review"
  ON public.video_reviews FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Auto-update updated_at on row change
CREATE TRIGGER video_reviews_set_updated_at
  BEFORE UPDATE ON public.video_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();