-- Admin role infrastructure: app_role enum, user_roles table, has_role() helper.
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- auth-only: read via the has_role security-definer fn — do NOT grant anon
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Members can read their own roles (to know if they're an admin for nav).
CREATE POLICY "Members read own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles
                     WHERE user_id = _user_id AND role = _role) $$;

-- Grant the owner (mow_man33@hotmail.com) the admin role.
INSERT INTO public.user_roles (user_id, role)
VALUES ('29cbf2e1-6bd2-45e5-89b0-a7ced7061225', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Sign-in tracking: one row per sign-in event per member.
CREATE TABLE public.sign_in_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.sign_in_events TO authenticated;
GRANT ALL ON public.sign_in_events TO service_role;
ALTER TABLE public.sign_in_events ENABLE ROW LEVEL SECURITY;

-- Members insert their own sign-in events.
CREATE POLICY "Members insert own sign-in event"
  ON public.sign_in_events FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Only admins read sign-in events (analytics). Uses has_role security definer.
CREATE POLICY "Admins read all sign-in events"
  ON public.sign_in_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------------------
-- Video view tracking: one row per video play per member.
CREATE TABLE public.video_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  youtube_id text NOT NULL,
  video_name text,
  category_badge text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.video_views TO authenticated;
GRANT ALL ON public.video_views TO service_role;
ALTER TABLE public.video_views ENABLE ROW LEVEL SECURITY;

-- Members insert their own view events.
CREATE POLICY "Members insert own video view"
  ON public.video_views FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Only admins read all view events (analytics).
CREATE POLICY "Admins read all video views"
  ON public.video_views FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));