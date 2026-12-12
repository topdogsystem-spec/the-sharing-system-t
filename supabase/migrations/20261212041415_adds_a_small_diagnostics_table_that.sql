-- Records failed sign-up attempts so a member who reports "I got an error"
-- can be diagnosed precisely instead of guessed at. Insert-only for the
-- public sign-up form; readable by admins only.
CREATE TABLE IF NOT EXISTS public.signup_failures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  error_message text NOT NULL,
  error_code text,
  error_status integer,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS signup_failures_created_idx
  ON public.signup_failures (created_at DESC);

GRANT INSERT ON public.signup_failures TO anon, authenticated;
GRANT SELECT ON public.signup_failures TO authenticated;
GRANT ALL ON public.signup_failures TO service_role;

ALTER TABLE public.signup_failures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can log a signup failure"
  ON public.signup_failures FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins read signup failures"
  ON public.signup_failures FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));