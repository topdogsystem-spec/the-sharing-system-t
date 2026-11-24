CREATE TABLE public.video_testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  youtube_id text NOT NULL,
  first_name text NOT NULL,
  rating integer NOT NULL DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
  testimonial text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX video_testimonials_youtube_idx ON public.video_testimonials (youtube_id, position);

GRANT SELECT ON public.video_testimonials TO anon, authenticated;
GRANT ALL ON public.video_testimonials TO service_role;

ALTER TABLE public.video_testimonials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read video testimonials" ON public.video_testimonials
  FOR SELECT TO anon, authenticated USING (true);