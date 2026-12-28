-- =====================================================================
-- 01_schema.sql — the complete database schema, built from the project's
-- migration history (99 files, in the order they were applied).
-- Run this on the new server BEFORE 02_auth_users.sql / 03_data.sql.
-- =====================================================================

-- ---------- 20261023200255_add_saved_video_favorites_per_user.sql ----------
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

-- ---------- 20261023210308_add_user_profiles_with_name_and_phone.sql ----------
-- Per-user profile collected at sign-up: first/last name, phone (optional),
-- and consent to receive text correspondence about future enhancements.
-- Users cannot access the site until their profile is filled out.
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL,
  phone text,
  sms_consent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Grants: authenticated users manage their own row; service_role for admin.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Owners can read their own profile
CREATE POLICY "Users read own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

-- Owners can insert their own profile
CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

-- Owners can update their own profile
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Owners can delete their own profile
CREATE POLICY "Users delete own profile"
  ON public.profiles FOR DELETE TO authenticated
  USING (auth.uid() = id);

-- Auto-update updated_at on row change
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- 20261023210313_revoke_execute_on_set_updated_at_trigger.sql ----------
-- set_updated_at is only invoked by a trigger, not by users. Revoke direct
-- execution from PUBLIC/anon/authenticated so it cannot be called directly.
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM authenticated;

-- ---------- 20261026193800_adds_a_per_video_rating_and_review.sql ----------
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

-- ---------- 20261026194256_tighten_the_video_review_text_limit.sql ----------
-- Tighten the review text limit from 500 to 250 characters. Truncate any
-- existing reviews that exceed the new limit first so the constraint can be
-- added without violating existing rows.
UPDATE public.video_reviews
SET review = substr(review, 1, 250)
WHERE review IS NOT NULL AND char_length(review) > 250;

ALTER TABLE public.video_reviews DROP CONSTRAINT IF EXISTS video_reviews_review_check;
ALTER TABLE public.video_reviews ADD CONSTRAINT video_reviews_review_check
  CHECK (review IS NULL OR char_length(review) <= 250);

-- ---------- 20261028185319_add_admin_roles_sign_in_and_video_view.sql ----------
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

-- ---------- 20261028185449_revoke_execute_on_has_role_from_public.sql ----------
-- has_role is called from RLS policies scoped TO authenticated, so
-- authenticated must retain EXECUTE. Revoke the broader grants.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;

-- ---------- 20261028190234_backfills_the_sign_in_events_analytics.sql ----------
-- Backfill sign_in_events from the historical sign-in data Cloud already
-- records per user in auth.users. No auth schema data is changed; we only
-- read from it.
--
-- Each member gets a sign-in event at their account creation time (their
-- initial sign-up doubles as their first sign-in).
INSERT INTO public.sign_in_events (user_id, occurred_at)
SELECT id, created_at
FROM auth.users
WHERE created_at IS NOT NULL;

-- Members who have signed in again since signing up get a second event at
-- their most recent sign-in time. auth.users only retains the *last*
-- sign-in time (intermediate sign-ins are overwritten), so this is the
-- best available reconstruction of returning-member activity.
INSERT INTO public.sign_in_events (user_id, occurred_at)
SELECT id, last_sign_in_at
FROM auth.users
WHERE last_sign_in_at IS NOT NULL
  AND last_sign_in_at <> created_at;

-- ---------- 20261028192705_grants_carol_berardi_the_admin_role_so.sql ----------
-- Grant Carol Berardi the admin role.
INSERT INTO public.user_roles (user_id, role)
VALUES ('550d7634-4315-4b65-9d25-f0c5ed0d6159', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- ---------- 20261029155553_adds_a_copy_link_clicks_analytics_table.sql ----------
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

-- ---------- 20261029160455_grant_judy_bishop_and_regina_saunders.sql ----------
-- Grant Judy Bishop and Regina Saunders the admin role.
INSERT INTO public.user_roles (user_id, role)
VALUES
  ('482d8d00-e660-429a-a364-361d7f9e9dea', 'admin'),
  ('ec6d117f-5f41-4feb-965b-b7794046c129', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- ---------- 20261109204008_add_responsible_sharing_agreement.sql ----------
-- Records each member's electronic acceptance of the Responsible Sharing
-- Agreement. One row per user per agreement version, so re-acceptance can
-- be required later if the agreement is updated.
CREATE TABLE public.agreement_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  agreement_version text NOT NULL DEFAULT '1',
  accepted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, agreement_version)
);

GRANT SELECT, INSERT ON public.agreement_acceptances TO authenticated;
GRANT ALL ON public.agreement_acceptances TO service_role;

ALTER TABLE public.agreement_acceptances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own agreement acceptances"
  ON public.agreement_acceptances
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own agreement acceptance"
  ON public.agreement_acceptances
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ---------- 20261109235437_adds_an_optional_affiliate_id_column_to.sql ----------
-- Add an optional Life's Abundance affiliate (realname) ID to each rep's profile.
-- Used to build credit-bearing Buy Now links on the public video pages.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS affiliate_id text;

-- The existing per-user RLS policies on profiles already cover SELECT/INSERT/UPDATE/DELETE
-- for authenticated owners, so no new policy or grant is needed for this column.

-- ---------- 20261110015414_adds_an_share_tokens_table_for_opaque.sql ----------
-- Opaque share tokens for premium video-page sharing.
--
-- A rep mints a short, unguessable token tied to their account + a video. The
-- public video page resolves the token server-side to the rep's affiliate id.
-- The raw affiliate id never appears in the share URL, so a non-entitled rep
-- cannot self-credit by editing the link (the old ?ref=<id> path is gone).

CREATE TABLE public.share_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  youtube_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.share_tokens TO authenticated;
GRANT ALL ON public.share_tokens TO service_role;
ALTER TABLE public.share_tokens ENABLE ROW LEVEL SECURITY;

-- Members can read their own tokens (e.g. to reuse an existing one).
CREATE POLICY "Members read own share tokens"
  ON public.share_tokens FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Only admins can mint tokens today (the Copy Page button is admin-only while
-- this is a trial). When the paid tier ships, add a 'premium' app_role value
-- and widen this check to `has_role(... 'admin') OR has_role(... 'premium')`.
-- Enforced at the DB layer so even a direct client insert by a non-entitled
-- rep is rejected.
CREATE POLICY "Admins insert own share tokens"
  ON public.share_tokens FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

-- Public, read-only resolution: token -> affiliate id. SECURITY DEFINER so it
-- can join profiles without exposing either table to anon. Returns only the
-- affiliate id (already public in Buy Now URLs) — no PII.
CREATE OR REPLACE FUNCTION public.resolve_share_token(_token text)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.affiliate_id
  FROM public.share_tokens s
  JOIN public.profiles p ON p.id = s.user_id
  WHERE s.token = _token
  LIMIT 1
$$;

GRANT EXECUTE ON FUNCTION public.resolve_share_token(text) TO anon, authenticated, service_role;

-- ---------- 20261110161401_adds_a_share_bundles_table_so_a_rep_can.sql ----------
-- Opaque share bundles for premium multi-video sharing.
--
-- A rep selects up to 4 videos and mints a single opaque token tied to their
-- account. The public /b/<token> page resolves the token server-side to the
-- rep's affiliate id + the ordered list of video ids. The raw affiliate id
-- never appears in the share URL, so a non-entitled rep cannot self-credit by
-- editing the link — same security model as single-video share_tokens.

CREATE TABLE public.share_bundles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_ids text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT share_bundles_video_ids_length
    CHECK (cardinality(video_ids) BETWEEN 1 AND 4)
);

GRANT SELECT, INSERT ON public.share_bundles TO authenticated;
GRANT ALL ON public.share_bundles TO service_role;
ALTER TABLE public.share_bundles ENABLE ROW LEVEL SECURITY;

-- Members can read their own bundles.
CREATE POLICY "Members read own share bundles"
  ON public.share_bundles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Only admins can mint bundles today (the Select mode + Copy Bundle Link is
-- admin-only while this is a trial). When the paid tier ships, widen this to
-- `has_role(... 'admin') OR has_role(... 'premium')`.
CREATE POLICY "Admins insert own share bundles"
  ON public.share_bundles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

-- Public, read-only resolution: token -> { affiliate_id, video_ids }.
-- SECURITY DEFINER so it can join profiles without exposing either table to
-- anon. Returns only the affiliate id (already public in Buy Now URLs) and
-- the video ids — no PII.
CREATE OR REPLACE FUNCTION public.resolve_share_bundle(_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'affiliate_id', p.affiliate_id,
    'video_ids', b.video_ids
  )
  FROM public.share_bundles b
  JOIN public.profiles p ON p.id = b.user_id
  WHERE b.token = _token
  LIMIT 1
$$;

GRANT EXECUTE ON FUNCTION public.resolve_share_bundle(text) TO anon, authenticated, service_role;

-- ---------- 20261111194948_add_share_page_view_and_buy_now_click.sql ----------
-- Track views and Buy Now clicks on the premium share pages (/v/<id> and
-- /b/<token>), attributed to the sharing rep through their opaque share token.
-- This powers the rep-facing analytics dashboard: page views, Buy Now clicks,
-- and click-through rate per shared page.

CREATE TABLE public.share_page_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Which rep's share this event belongs to (the rep who minted the token).
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- 'video' for /v/<id> pages, 'bundle' for /b/<token> pages.
  page_type text NOT NULL CHECK (page_type IN ('video', 'bundle')),
  -- The opaque token used to reach the page (nullable for direct visits).
  share_token text,
  -- 'view' when the page loads, 'buy_click' when Buy Now is clicked.
  event_type text NOT NULL CHECK (event_type IN ('view', 'buy_click')),
  -- The YouTube id(s) shown. For a video page, one id; for a bundle, the
  -- first id (the dashboard joins the rest from the bundle row).
  youtube_id text,
  -- Anonymous visitor id (stored in the visitor's localStorage) so we can
  -- count unique visitors without identifying anyone.
  visitor_id text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX share_page_events_user_idx ON public.share_page_events (user_id, occurred_at DESC);
CREATE INDEX share_page_events_token_idx ON public.share_page_events (share_token);

GRANT SELECT, INSERT ON public.share_page_events TO authenticated;
GRANT SELECT, INSERT ON public.share_page_events TO anon;
GRANT ALL ON public.share_page_events TO service_role;
ALTER TABLE public.share_page_events ENABLE ROW LEVEL SECURITY;

-- Anonymous visitors (prospects) record view/buy_click events as they land
-- on a shared page. The page is public, so anon inserts must be allowed.
-- The rep's user_id is supplied by the page (resolved from the token), not
-- taken from auth.uid() — there is no signed-in user on a public share page.
CREATE POLICY "Anyone can insert share page events"
  ON public.share_page_events FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- Reps can read only their own events (for their personal dashboard).
CREATE POLICY "Members read own share page events"
  ON public.share_page_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ---------- 20261112134503_creates_the_share_page_events_table.sql ----------
CREATE TABLE IF NOT EXISTS public.share_page_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  page_type text NOT NULL CHECK (page_type IN ('video', 'bundle')),
  share_token text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('view', 'buy_click')),
  youtube_id text,
  visitor_id text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS share_page_events_user_idx ON public.share_page_events (user_id, occurred_at);
CREATE INDEX IF NOT EXISTS share_page_events_token_idx ON public.share_page_events (share_token);

GRANT SELECT ON public.share_page_events TO authenticated;
GRANT ALL ON public.share_page_events TO service_role;

ALTER TABLE public.share_page_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reps read their own share events"
  ON public.share_page_events
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- ---------- 20261112161156_adds_an_optional_recipient_name_column.sql ----------
-- Add an optional recipient_name to share_tokens and share_bundles so a rep
-- can tag a share link with the person they're sharing it with. The name is
-- visible only to that rep (RLS) and admins — never shown to the prospect or
-- on the public page. It lets the rep see, on their My Share Stats dashboard,
-- which specific contacts are engaging with each shared video page.

ALTER TABLE public.share_tokens  ADD COLUMN IF NOT EXISTS recipient_name text;
ALTER TABLE public.share_bundles ADD COLUMN IF NOT EXISTS recipient_name text;

GRANT UPDATE ON public.share_tokens  TO authenticated;
GRANT UPDATE ON public.share_bundles TO authenticated;

CREATE POLICY "Admins update own share tokens"
  ON public.share_tokens FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins update own share bundles"
  ON public.share_bundles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

-- ---------- 20261112163430_grant_dennis_berardi_the_admin_role.sql ----------
-- Grant Dennis Berardi the admin role.
INSERT INTO public.user_roles (user_id, role)
VALUES ('622e7fca-563a-480a-b9b0-7c0090a1ab06', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- ---------- 20261112172413_adds_announcements_and_per_user_read.sql ----------
-- Announcements table (admin-authored messages shown to members)
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Per-user read tracking (which announcements each member has seen)
CREATE TABLE IF NOT EXISTS public.announcement_reads (
  announcement_id uuid NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

-- Grants: members can read announcements + their own reads; admins can manage everything
GRANT SELECT ON public.announcements TO authenticated;
GRANT SELECT ON public.announcement_reads TO authenticated;
GRANT ALL ON public.announcements TO service_role;
GRANT ALL ON public.announcement_reads TO service_role;

-- RLS: announcements visible to all signed-in members
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can read announcements"
  ON public.announcements FOR SELECT TO authenticated USING (true);

-- RLS: members can only see their own read records
ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own announcement reads"
  ON public.announcement_reads FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Members insert own announcement read"
  ON public.announcement_reads FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Admins can manage announcements (service_role handles admin writes via server fns)
-- Admin UI uses requireSupabaseAuth + has_role check, so no direct admin RLS needed here.

-- Helpful index for the unread query
CREATE INDEX IF NOT EXISTS announcement_reads_user_id_idx ON public.announcement_reads(user_id);

-- ---------- 20261112173558_add_storage_policies_for_announcement.sql ----------
-- RLS policies on storage.objects so admins can upload images to the
-- public "announcements" bucket and any signed-in member can read them.
-- The bucket is public, so anon reads already work; these policies cover
-- authenticated uploads (admin-only) and explicit authenticated reads.

CREATE POLICY "Anyone can read announcement images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'announcements');

CREATE POLICY "Admins can upload announcement images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'announcements'
    AND public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Admins can delete announcement images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'announcements'
    AND public.has_role(auth.uid(), 'admin')
  );

-- ---------- 20261112181109_adds_a_video_completions_table_that.sql ----------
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

-- ---------- 20261112195506_add_per_user_watched_videos_markers.sql ----------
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

-- ---------- 20261113235336_adds_a_per_user_announcement_dismissals.sql ----------
-- Per-user announcement dismissals (member "deletes" a message from their
-- own notification center without affecting other users' views).
CREATE TABLE IF NOT EXISTS public.announcement_dismissals (
  announcement_id uuid NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dismissed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

-- Grants: members can read + insert their own dismissals; service_role manages all.
GRANT SELECT, INSERT ON public.announcement_dismissals TO authenticated;
GRANT ALL ON public.announcement_dismissals TO service_role;

-- RLS: members can only see and create their own dismissal records.
ALTER TABLE public.announcement_dismissals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own dismissals"
  ON public.announcement_dismissals FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Members insert own dismissals"
  ON public.announcement_dismissals FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Helpful index for the per-user dismissal lookup.
CREATE INDEX IF NOT EXISTS announcement_dismissals_user_id_idx
  ON public.announcement_dismissals(user_id);

-- ---------- 20261114020744_adds_an_optional_title_to_share_bundles.sql ----------
-- Add an optional title to share_bundles (and share_tokens for parity) so a
-- rep can name their Custom Link page. For bundles the title is shown as the
-- page heading above the first video and used as the link-preview (og:title)
-- title when the rep texts the link. The title is stored on the token row and
-- is public (it appears on the shared page), so no PII concern — it is a label
-- the rep chooses, like "Plant-Based Protein Info".

ALTER TABLE public.share_bundles ADD COLUMN IF NOT EXISTS title text;
ALTER TABLE public.share_tokens  ADD COLUMN IF NOT EXISTS title text;

-- Return the title from the public bundle resolution RPC so the public
-- /b/<token> page (and its link preview) can use the rep-chosen title.
CREATE OR REPLACE FUNCTION public.resolve_share_bundle(_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'affiliate_id', p.affiliate_id,
    'video_ids', b.video_ids,
    'title', b.title
  )
  FROM public.share_bundles b
  JOIN public.profiles p ON p.id = b.user_id
  WHERE b.token = _token
  LIMIT 1
$$;

GRANT EXECUTE ON FUNCTION public.resolve_share_bundle(text) TO anon, authenticated, service_role;

-- ---------- 20261116181443_adds_premium_to_the_app_role_enum_so.sql ----------
-- Add 'premium' to the app_role enum so the payments webhook can grant it
-- to paying members. Existing roles (admin, moderator, user) are unaffected.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'premium';

-- ---------- 20261116201956_creates_a_premium_subscriptions_table.sql ----------
-- Track premium subscription status per member so the admin dashboard can
-- distinguish "never subscribed" from "canceled". The webhook upserts a row
-- here on subscribe (status='active') and on cancel (status='canceled').
-- The premium *role* in user_roles still gates feature access; this table
-- only records history/status for reporting.
CREATE TABLE IF NOT EXISTS public.premium_subscriptions (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.premium_subscriptions TO authenticated;
GRANT ALL ON public.premium_subscriptions TO service_role;
ALTER TABLE public.premium_subscriptions ENABLE ROW LEVEL SECURITY;

-- Members can read their own subscription status.
CREATE POLICY "Users read own premium subscription"
  ON public.premium_subscriptions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Backfill: any member who currently has the premium role is 'active'.
INSERT INTO public.premium_subscriptions (user_id, email, status)
SELECT ur.user_id, COALESCE(u.email, ''), 'active'
FROM public.user_roles ur
LEFT JOIN auth.users u ON u.id = ur.user_id
WHERE ur.role = 'premium'
ON CONFLICT (user_id) DO NOTHING;

-- ---------- 20261116212511_creates_a_premium_promotion_grants.sql ----------
-- Promotional premium grants: members who watch every distinct video in the
-- library during the 7-day promotional window (2026-11-16 -> 2026-11-23) get
-- 30 days of Share Plus (premium) access for free. After 30 days the grant
-- expires and the premium role is revoked (unless the member has since
-- subscribed via the payments webhook). One row per user.
CREATE TABLE IF NOT EXISTS public.premium_promotion_grants (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (user_id)
);

GRANT SELECT ON public.premium_promotion_grants TO authenticated;
GRANT ALL ON public.premium_promotion_grants TO service_role;
ALTER TABLE public.premium_promotion_grants ENABLE ROW LEVEL SECURITY;

-- Members can read their own promotion grant (to check their status).
CREATE POLICY "Users read own promotion grant"
  ON public.premium_promotion_grants FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ---------- 20261117004104_adds_a_3_day_grace_period_to_the.sql ----------
-- Add a grace-period purge timestamp to promotion grants. After the 30-day
-- free Share Plus period expires, the member gets a 3-day grace window to
-- upgrade before their free-period share stats are purged. purge_at =
-- expires_at + 3 days. If the member upgrades (active subscription) before
-- purge_at, the grant row is cleared (no purge) and stats are retained.
ALTER TABLE public.premium_promotion_grants
  ADD COLUMN IF NOT EXISTS purge_at timestamptz;

-- Backfill purge_at for any existing grants (expires_at + 3 days).
UPDATE public.premium_promotion_grants
SET purge_at = expires_at + interval '3 days'
WHERE purge_at IS NULL;

-- Track whether the free-period stats have been purged, so we don't re-purge.
ALTER TABLE public.premium_promotion_grants
  ADD COLUMN IF NOT EXISTS purged_at timestamptz;

-- ---------- 20261117142304_logs_the_all_videos_watched_workflow.sql ----------
-- Records that the all-videos-watched workflow event has fired for a member,
-- so the trigger is idempotent (fires once per member). Keyed by user_id +
-- trigger_type.
CREATE TABLE public.workflow_triggers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trigger_type text NOT NULL,
  fired_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, trigger_type)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workflow_triggers TO authenticated;
GRANT ALL ON public.workflow_triggers TO service_role;

ALTER TABLE public.workflow_triggers ENABLE ROW LEVEL SECURITY;

-- Owners can read their own trigger log
CREATE POLICY "Users read own workflow triggers"
  ON public.workflow_triggers FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Owners can insert their own trigger log
CREATE POLICY "Users insert own workflow triggers"
  ON public.workflow_triggers FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Owners can delete their own trigger log
CREATE POLICY "Users delete own workflow triggers"
  ON public.workflow_triggers FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ---------- 20261117210632_tracks_release_forms_shared_by_reps_and.sql ----------
-- Tracks release forms shared by reps (premium/admin) so they can see who
-- they sent the Video Release Form to and whether that person signed it.
create table if not exists public.release_form_shares (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_name text,
  signed boolean not null default false,
  signer_first_name text,
  signer_last_name text,
  signer_email text,
  signed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Reps own their own release-form shares.
grant select, insert, update, delete on public.release_form_shares to authenticated;
grant all on public.release_form_shares to service_role;

alter table public.release_form_shares enable row level security;

-- Owners can read, insert, update, and delete their own rows.
create policy "Owners manage own release form shares"
  on public.release_form_shares
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- A public visitor can look up a share by token (to mark it signed) without
-- authenticating. Only the token + signed columns are needed publicly; the
-- service_role handles the actual write, so anon only needs SELECT to resolve
-- the token.
create policy "Public resolves release form share by token"
  on public.release_form_shares
  for select to anon
  using (true);

grant select on public.release_form_shares to anon;

-- ---------- 20261117225204_adds_a_signature_image_column_and_an.sql ----------
-- Store the captured signature image (data URL) and an archived flag on each
-- release-form share so signed forms can be archived and viewed later.
alter table public.release_form_shares
  add column if not exists signature_data_url text,
  add column if not exists archived boolean not null default false;

-- service_role already has all privileges on this table; no new grants needed.

-- ---------- 20261117230523_adds_a_deleted_by_user_boolean_flag.sql ----------
alter table public.release_form_shares
  add column if not exists deleted_by_user boolean not null default false;

-- ---------- 20261119172001_adds_a_learn_more_event_type_to_the.sql ----------
ALTER TABLE public.share_page_events
  DROP CONSTRAINT IF EXISTS share_page_events_event_type_check;
ALTER TABLE public.share_page_events
  ADD CONSTRAINT share_page_events_event_type_check
  CHECK (event_type IN ('view', 'buy_click', 'completion', 'learn_more'));

-- ---------- 20261119174906_adds_a_purchased_flag_to_share_links.sql ----------
-- Adds a manual 'purchased' flag to each share link (single-video token and
-- multi-video bundle) so a rep can record that the recipient became a customer.
-- Drives a customer-conversion stat on My Sharing Stats: purchased links /
-- total links. The rep ticks the box themselves; it is not set by the storefront.

ALTER TABLE public.share_tokens
  ADD COLUMN IF NOT EXISTS purchased boolean NOT NULL DEFAULT false;

ALTER TABLE public.share_bundles
  ADD COLUMN IF NOT EXISTS purchased boolean NOT NULL DEFAULT false;

-- Allow the owner to toggle their own link's purchased flag from the browser.
GRANT UPDATE ON public.share_tokens TO authenticated;
GRANT UPDATE ON public.share_bundles TO authenticated;

CREATE POLICY "Members update own share tokens purchased"
  ON public.share_tokens FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members update own share bundles purchased"
  ON public.share_bundles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ---------- 20261119222331_creates_support_tickets_table.sql ----------
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  email text not null,
  message text not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

-- ---------- 20261119222342_adds_support_replies_reply_reads_and.sql ----------
create table if not exists public.support_replies (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_role text not null default 'admin',
  body text not null,
  created_at timestamptz not null default now()
);

-- ---------- 20261119222348_adds_reply_reads_and_admin_chat_tables.sql ----------
create table if not exists public.support_reply_reads (
  reply_id uuid not null references public.support_replies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (reply_id, user_id)
);

-- ---------- 20261119222351_adds_admin_chat_messages_table.sql ----------
create table if not exists public.admin_chat_messages (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- ---------- 20261119222357_adds_columns_to_support_tickets_table.sql ----------
alter table public.support_tickets add column if not exists first_name text;
alter table public.support_tickets add column if not exists last_name text;
alter table public.support_tickets add column if not exists phone text;
alter table public.support_tickets add column if not exists assigned_to uuid references auth.users(id) on delete set null;
alter table public.support_tickets add column if not exists updated_at timestamptz not null default now();

-- ---------- 20261119222401_adds_grants_for_support_and_chat_tables.sql ----------
grant select, insert, update, delete on public.support_tickets to authenticated;
grant all on public.support_tickets to service_role;
grant select, insert, update, delete on public.support_replies to authenticated;
grant all on public.support_replies to service_role;
grant select, insert, update, delete on public.support_reply_reads to authenticated;
grant all on public.support_reply_reads to service_role;
grant select, insert, update, delete on public.admin_chat_messages to authenticated;
grant all on public.admin_chat_messages to service_role;

-- ---------- 20261119222404_enables_rls_and_adds_policies_for.sql ----------
alter table public.support_tickets enable row level security;

create policy "Owners manage own support tickets"
  on public.support_tickets
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Admins manage all support tickets"
  on public.support_tickets
  for all to authenticated
  using (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
        and user_roles.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
        and user_roles.role = 'admin'
    )
  );

-- ---------- 20261119222411_enables_rls_on_support_replies.sql ----------
alter table public.support_replies enable row level security;

-- ---------- 20261119222413_adds_read_policy_for_support_replies.sql ----------
create policy "Read support replies"
  on public.support_replies
  for select to authenticated
  using (
    exists (
      select 1 from public.support_tickets t
      where t.id = support_replies.ticket_id
      and t.user_id = auth.uid()
    )
  );

-- ---------- 20261119222417_adds_admin_read_and_insert_policies_for.sql ----------
create policy "Admins read all support replies"
  on public.support_replies
  for select to authenticated
  using (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
  );

create policy "Admins insert support replies"
  on public.support_replies
  for insert to authenticated
  with check (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
  );

-- ---------- 20261119222419_adds_author_update_delete_policy_for.sql ----------
create policy "Authors manage own support reply"
  on public.support_replies
  for update to authenticated
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

-- ---------- 20261119222423_enables_rls_and_adds_policy_for_support.sql ----------
alter table public.support_reply_reads enable row level security;

create policy "Owners manage own reply reads"
  on public.support_reply_reads
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------- 20261119222426_enables_rls_and_adds_policy_for_admin.sql ----------
alter table public.admin_chat_messages enable row level security;

create policy "Admins manage admin chat"
  on public.admin_chat_messages
  for all to authenticated
  using (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
  );

-- ---------- 20261120003102_adds_an_admin_chat_reads_table_that.sql ----------
create table if not exists public.admin_chat_reads (
  message_id uuid not null references public.admin_chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

alter table public.admin_chat_reads enable row level security;

create policy "Admins manage own chat reads"
  on public.admin_chat_reads
  for all to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
  );

grant select, insert, update, delete on public.admin_chat_reads to authenticated;
grant all on public.admin_chat_reads to service_role;

-- ---------- 20261120004911_adds_a_user_acknowledged_flag_to.sql ----------
ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS user_acknowledged boolean NOT NULL DEFAULT false;

-- ---------- 20261120010154_adds_an_is_resolution_boolean_flag_to.sql ----------
alter table public.support_replies
  add column if not exists is_resolution boolean not null default false;

-- Backfill: any existing reply whose body is exactly "Marked as resolved."
-- is already treated as a resolution by the UI, so flag it for consistency.
update public.support_replies
  set is_resolution = true
  where body = 'Marked as resolved.';

-- Grant access (service_role already has ALL from the original migration).
grant select, insert, update, delete on public.support_replies to authenticated;
grant all on public.support_replies to service_role;

-- ---------- 20261120011854_add_chat_color_and_edited_timestamps.sql ----------
-- Add a per-admin chat color preference to profiles (used for admin chat
-- bubble coloring). Nullable so existing rows are unaffected.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS chat_color text;

-- Track when chat messages and support replies were last edited (NULL until
-- the first edit), so the UI can show an "edited" indicator.
ALTER TABLE public.admin_chat_messages
  ADD COLUMN IF NOT EXISTS edited_at timestamptz;

ALTER TABLE public.support_replies
  ADD COLUMN IF NOT EXISTS edited_at timestamptz;

-- The profiles table already grants UPDATE TO authenticated and has an
-- owner-update RLS policy, so a user can update their own chat_color. No
-- extra grants or policies are needed.

-- ---------- 20261120021356_adds_super_admin_role_and_grants_it.sql ----------
-- Add a new super_admin role to the app_role enum.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';

-- Make has_role treat super_admin as satisfying any admin check, so all
-- existing RLS policies that use has_role(... 'admin') keep working for the
-- super_admin without needing to touch every policy.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
  OR (
    _role = 'admin'
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role = 'super_admin'
    )
  );
$function$;

-- Grant super_admin to the owner (mow_man33@hotmail.com).
INSERT INTO public.user_roles (user_id, role)
VALUES ('29cbf2e1-6bd2-45e5-89b0-a7ced7061225', 'super_admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- user_roles grants: authenticated can read their own rows, service_role full.
-- (Already granted by earlier migrations; restate for safety.)
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

-- ---------- 20261120021402_adds_super_admin_role_to_enum.sql ----------
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';

-- ---------- 20261120021409_updates_has_role_and_grants_super_admin.sql ----------
-- Make has_role treat super_admin as satisfying any admin check, so all
-- existing RLS policies that use has_role(... 'admin') keep working for the
-- super_admin without needing to touch every policy.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
  OR (
    _role = 'admin'
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role = 'super_admin'
    )
  );
$function$;

-- Grant super_admin to the owner (mow_man33@hotmail.com).
INSERT INTO public.user_roles (user_id, role)
VALUES ('29cbf2e1-6bd2-45e5-89b0-a7ced7061225', 'super_admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- user_roles grants: authenticated can read their own rows, service_role full.
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

-- ---------- 20261120202115_adds_an_is_draft_boolean_column_to_the.sql ----------
-- Add an is_draft flag so admins can save announcement progress without
-- publishing to members. Drafts are hidden from the member notification center.
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS is_draft boolean NOT NULL DEFAULT false;

-- Existing rows are published (already visible to members).
UPDATE public.announcements SET is_draft = false WHERE is_draft IS NULL;

-- ---------- 20261122022405_increases_the_video_review_character.sql ----------
-- Raise the review text limit from 250 to 300 characters. Truncate any
-- existing reviews that exceed the new limit first so the constraint can be
-- added without violating existing rows.
UPDATE public.video_reviews
SET review = substr(review, 1, 300)
WHERE review IS NOT NULL AND char_length(review) > 300;

ALTER TABLE public.video_reviews DROP CONSTRAINT IF EXISTS video_reviews_review_check;
ALTER TABLE public.video_reviews ADD CONSTRAINT video_reviews_review_check
  CHECK (review IS NULL OR char_length(review) <= 300);

-- ---------- 20261122025417_adds_a_category_column_to_the_support.sql ----------
alter table public.support_tickets
  add column if not exists category text not null default 'General';

-- Backfill any pre-column rows (NULL is impossible with NOT NULL default, but
-- guard against the case where the column was added without a default).
update public.support_tickets set category = 'General' where category is null;

-- ---------- 20261123010924_adds_an_optional_recipient_id_column_to.sql ----------
-- Adds an optional recipient_id to admin_chat_messages so an admin can
-- start a private 1-on-1 thread with another admin. recipient_id IS NULL
-- means the message goes to the shared "All admins" room (existing
-- behavior). A non-null recipient_id means a private DM between
-- author_id and recipient_id.

ALTER TABLE public.admin_chat_messages
  ADD COLUMN IF NOT EXISTS recipient_id uuid references auth.users(id) on delete cascade;

-- Index to quickly load a single thread (shared room or a 1-on-1 pair).
CREATE INDEX IF NOT EXISTS admin_chat_messages_recipient_idx
  ON public.admin_chat_messages (recipient_id, created_at);

-- Replace the existing broad "Admins manage admin chat" policy with one
-- that still lets every admin read/write the shared room (recipient_id IS
-- NULL) but restricts private DMs to the two participants only.
DROP POLICY IF EXISTS "Admins manage admin chat" ON public.admin_chat_messages;

CREATE POLICY "Admins manage admin chat"
  ON public.admin_chat_messages
  FOR ALL TO authenticated
  USING (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
    and (
      recipient_id is null
      or author_id = auth.uid()
      or recipient_id = auth.uid()
    )
  )
  WITH CHECK (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
    and (
      recipient_id is null
      or author_id = auth.uid()
      or recipient_id = auth.uid()
    )
  );

-- ---------- 20261123232816_removes_duplicate_view_and_completion.sql ----------
DELETE FROM public.share_page_events e
WHERE e.event_type IN ('view', 'completion')
  AND e.visitor_id IS NOT NULL
  AND e.id <> (
    SELECT sub.id
    FROM public.share_page_events sub
    WHERE sub.user_id = e.user_id
      AND sub.share_token = e.share_token
      AND sub.visitor_id = e.visitor_id
      AND sub.event_type = e.event_type
      AND (sub.youtube_id IS NOT DISTINCT FROM e.youtube_id)
    ORDER BY sub.occurred_at ASC
    LIMIT 1
  );

-- ---------- 20261123233801_removes_all_remaining_duplicate_view.sql ----------
-- Remove all duplicate view/completion events per visitor+token+video,
-- keeping only the earliest row in each group. COALESCE maps NULL
-- youtube_id to a sentinel so rows with NULL youtube_id are grouped too.
WITH ranked AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY share_token, event_type,
                   COALESCE(youtube_id, '00000000-null-sentinel'), visitor_id
      ORDER BY occurred_at ASC, id ASC
    ) AS rn
  FROM public.share_page_events
  WHERE event_type IN ('view', 'completion')
    AND visitor_id IS NOT NULL
)
DELETE FROM public.share_page_events
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- Atomic dedup: a unique partial index so two concurrent requests
-- can never both insert a view/completion for the same visitor+token+video.
-- Only applies to view & completion events with a real visitor_id;
-- buy_click and learn_more are never deduped (multiple clicks are a real signal).
CREATE UNIQUE INDEX IF NOT EXISTS idx_share_events_dedup
ON public.share_page_events (share_token, event_type, youtube_id, visitor_id)
WHERE event_type IN ('view', 'completion') AND visitor_id IS NOT NULL;

-- ---------- 20261123234238_stops_deduping_page_views_so_every.sql ----------
-- Remove duplicate COMPLETION events per visitor+token+video, keeping only
-- the earliest row in each group. Views are intentionally NOT deduped —
-- every visit/refresh should count toward the page-view total. Only
-- completions are deduped so the completion count stays stable and the
-- watched percentage (completions ÷ unique viewers) cannot change on refresh.
WITH ranked AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY share_token, event_type,
                   COALESCE(youtube_id, '00000000-null-sentinel'), visitor_id
      ORDER BY occurred_at ASC, id ASC
    ) AS rn
  FROM public.share_page_events
  WHERE event_type = 'completion'
    AND visitor_id IS NOT NULL
)
DELETE FROM public.share_page_events
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- Drop the old unique index that deduped BOTH views and completions. We now
-- want views to insert on every refresh, so the index must only constrain
-- completions.
DROP INDEX IF EXISTS public.idx_share_events_dedup;

-- Atomic dedup for completions only: two concurrent completion requests
-- for the same visitor+token+video cannot both insert. Views are never
-- constrained here, so every refresh adds a new view row as intended.
CREATE UNIQUE INDEX IF NOT EXISTS idx_share_events_completion_dedup
ON public.share_page_events (share_token, event_type, youtube_id, visitor_id)
WHERE event_type = 'completion' AND visitor_id IS NOT NULL;

-- ---------- 20261124013640_stops_deduping_video_completions_so.sql ----------
-- Track every watch session (including partial watches and re-watches)
-- instead of deduping completions to one-per-visitor. Each completion row
-- now carries the fraction of the video actually watched (watch_pct), and
-- the dashboard computes the watched % as the average watch_pct across all
-- sessions — so a partial watch lowers it and a re-watch adds another data
-- point. Dropping this index lets multiple completion rows per visitor
-- coexist.
DROP INDEX IF EXISTS public.idx_share_events_completion_dedup;

-- ---------- 20261124131248_updates_the_single_video_share_token.sql ----------
-- The existing resolve_share_token returns `text` (affiliate id only). We now
-- also need the rep-chosen custom title, so the return type changes to jsonb.
-- DROP first (Postgres forbids changing a function's return type in place), then
-- recreate. Mirrors resolve_share_bundle which already returns jsonb + title.
DROP FUNCTION IF EXISTS public.resolve_share_token(text);

CREATE OR REPLACE FUNCTION public.resolve_share_token(_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'affiliate_id', p.affiliate_id,
    'title', s.title
  )
  FROM public.share_tokens s
  JOIN public.profiles p ON p.id = s.user_id
  WHERE s.token = _token
  LIMIT 1
$$;

GRANT EXECUTE ON FUNCTION public.resolve_share_token(text) TO anon, authenticated, service_role;

-- ---------- 20261124140905_keeps_one_completion_row_per_member_per.sql ----------
-- Collapse duplicate video_completions rows: one row per (user_id, youtube_id),
-- keeping the highest watch_pct (and the most recent row on ties), so playback
-- sessions (pause / resume / re-watch) no longer inflate completion counts.
DELETE FROM public.video_completions a
USING public.video_completions b
WHERE a.user_id = b.user_id
  AND a.youtube_id = b.youtube_id
  AND a.id <> b.id
  AND (
    a.watch_pct < b.watch_pct
    OR (a.watch_pct = b.watch_pct AND a.occurred_at < b.occurred_at)
    OR (a.watch_pct = b.watch_pct AND a.occurred_at = b.occurred_at AND a.id < b.id)
  );

-- ---------- 20261124140914_stops_duplicate_completion_rows_per.sql ----------
-- Enforce one completion row per member per video at the database level.
-- (Duplicates already removed by the previous migration; this keeps it that way.)
CREATE UNIQUE INDEX IF NOT EXISTS video_completions_user_video_uniq
  ON public.video_completions (user_id, youtube_id);

-- ---------- 20261124185458_adds_video_testimonials_for_share_pages.sql ----------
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

-- ---------- 20261125195103_creates_two_public_read_only_reference.sql ----------
-- Table 1: food_products — premium food sizes, calories, prices, supplement containers.
CREATE TABLE IF NOT EXISTS public.food_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL,
  size text,
  product_group text NOT NULL,
  kcal_kg numeric DEFAULT 0,
  kcal_cup numeric DEFAULT 0,
  chews_per_container int DEFAULT 0,
  retail_price numeric DEFAULT 0,
  wholesale_price numeric DEFAULT 0,
  bag_weight_lbs numeric DEFAULT 0,
  bag_price numeric DEFAULT 0,
  system_price numeric DEFAULT 0,
  sort_order int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

GRANT SELECT ON public.food_products TO anon;
GRANT SELECT ON public.food_products TO authenticated;
GRANT ALL ON public.food_products TO service_role;

ALTER TABLE public.food_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read food products" ON public.food_products
  FOR SELECT TO anon USING (true);
CREATE POLICY "Auth read food products" ON public.food_products
  FOR SELECT TO authenticated USING (true);

INSERT INTO public.food_products (brand, size, product_group, kcal_kg, kcal_cup, chews_per_container, retail_price, wholesale_price, bag_weight_lbs, sort_order) VALUES
-- All Life Stage Dog Food Nutritional System
('All Life Stage Dog Food Nutritional System', 'Small', 'all_life_stage', 3706, 458, 0, 47.70, 41.34, 8, 1),
('All Life Stage Dog Food Nutritional System', 'Large', 'all_life_stage', 3706, 458, 0, 90.48, 78.99, 20, 2),
('All Life Stage Dog Food Nutritional System', 'XL',    'all_life_stage', 3706, 458, 0, 174.10, 155.44, 40, 3),
-- Small Breed Puppy Food Nutritional System
('Small Breed Puppy Food Nutritional System', 'Small', 'small_breed_puppy', 3865, 469, 0, 62.19, 55.47, 6.6, 1),
('Small Breed Puppy Food Nutritional System', 'Large', 'small_breed_puppy', 3865, 469, 0, 94.26, 83.03, 17.6, 2),
-- Large Breed Puppy Food Nutritional System
('Large Breed Puppy Food Nutritional System', 'Small', 'large_breed_puppy', 3700, 407, 0, 63.09, 55.91, 6.6, 1),
('Large Breed Puppy Food Nutritional System', 'Large', 'large_breed_puppy', 3700, 407, 0, 114.35, 103.72, 17.6, 2),
('Large Breed Puppy Food Nutritional System', 'XL',    'large_breed_puppy', 3700, 407, 0, 181.90, 162.81, 35.3, 3),
-- Weight Loss Dog Food Nutritional System
('Weight Loss Dog Food Nutritional System', 'Small', 'weight_loss', 3439, 330, 0, 63.09, 55.79, 6.6, 1),
('Weight Loss Dog Food Nutritional System', 'Large', 'weight_loss', 3439, 330, 0, 98.18, 86.60, 17.6, 2),
('Weight Loss Dog Food Nutritional System', 'XL',    'weight_loss', 3439, 330, 0, 202.82, 186.04, 35.3, 3),
-- All Life Stage Grain Free (prices TBD)
('All Life Stage Grain Free Nutritional System', 'Small', 'all_life_stage_grain_free', 3884, 501, 0, 0, 0, 0, 1),
('All Life Stage Grain Free Nutritional System', 'Large', 'all_life_stage_grain_free', 3884, 501, 0, 0, 0, 0, 2),
('All Life Stage Grain Free Nutritional System', 'XL',    'all_life_stage_grain_free', 3884, 501, 0, 0, 0, 0, 3),
-- Lamb and Rice (prices TBD)
('Lamb and Rice Dog Food Nutritional System', 'Small', 'lamb_rice', 3709, 427, 0, 0, 0, 0, 1),
('Lamb and Rice Dog Food Nutritional System', 'Large', 'lamb_rice', 3709, 427, 0, 0, 0, 0, 2),
('Lamb and Rice Dog Food Nutritional System', 'XL',    'lamb_rice', 3709, 427, 0, 0, 0, 0, 3),
-- Performance Dog Food
('Performance Dog Food for All Life Stages Nutritional System', null, 'performance', 3918, 502, 0, 0, 124.00, 40.0, 1),
-- Other Dog Foods
('Dream Wild Freeze-Dried Chicken & Turkey Recipe Adult Dog Food', '1.5lb', 'other_dog_foods', 4607, 299, 0, 57.75, 53.56, 1.5, 1),
('Dream Wild Freeze-Dried Chicken & Turkey Recipe Adult Dog Food', '3lb',   'other_dog_foods', 4607, 299, 0, 107.11, 101.86, 3.0, 2),
('Whelping Wonders', '40lb', 'other_dog_foods', 3795, 470, 0, 0, 119.00, 40.0, 3),
('Pork & Venison Canned Recipe', '5.5 ounce', 'canned', 0, 163, 0, 44.21, 40.92, 0, 1),
('Pork & Venison Canned Recipe', '13 ounce',  'canned', 0, 386, 0, 61.44, 57.10, 0, 2),
-- Companion Supplements: one Small (45ct) + one Large (90ct) container per food system.
('Companion Supplement All Life Stage Dog Food', 'Small', 'companion_supplement_all_life_stage', 0, 0, 45, 34.65, 30.46, 0, 1),
('Companion Supplement All Life Stage Dog Food', 'Large', 'companion_supplement_all_life_stage', 0, 0, 90, 49.35, 45.15, 0, 2),
('Companion Supplement Weight Loss Dog Food', 'Small', 'companion_supplement_weight_loss', 0, 0, 45, 36.75, 33.60, 0, 1),
('Companion Supplement Weight Loss Dog Food', 'Large', 'companion_supplement_weight_loss', 0, 0, 90, 53.56, 49.35, 0, 2),
('Companion Supplement Lamb Dog Food', 'Small', 'companion_supplement_lamb_rice', 0, 0, 45, 36.75, 32.56, 0, 1),
('Companion Supplement Lamb Dog Food', 'Large', 'companion_supplement_lamb_rice', 0, 0, 90, 51.45, 47.25, 0, 2),
('Companion Supplement Grain Free Dog Food', 'Small', 'companion_supplement_all_life_stage_grain_free', 0, 0, 45, 36.75, 32.56, 0, 1),
('Companion Supplement Grain Free Dog Food', 'Large', 'companion_supplement_all_life_stage_grain_free', 0, 0, 90, 51.45, 47.25, 0, 2),
('Companion Supplement Small Breed Puppy Food', 'Small', 'companion_supplement_small_breed_puppy', 0, 0, 45, 33.00, 29.00, 0, 1),
('Companion Supplement Small Breed Puppy Food', 'Large', 'companion_supplement_small_breed_puppy', 0, 0, 90, 47.00, 43.00, 0, 2),
('Companion Supplement Large Breed Puppy Food', 'Small', 'companion_supplement_large_breed_puppy', 0, 0, 45, 33.00, 29.00, 0, 1),
('Companion Supplement Large Breed Puppy Food', 'Large', 'companion_supplement_large_breed_puppy', 0, 0, 90, 47.00, 43.00, 0, 2);

-- Table 2: competitor_brands — competitor food data for the comparison feature.
CREATE TABLE IF NOT EXISTS public.competitor_brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL,
  calories_per_cup numeric DEFAULT 0,
  bag_weight_lbs numeric DEFAULT 0,
  price_per_bag numeric DEFAULT 0,
  owner text,
  sort_order int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

GRANT SELECT ON public.competitor_brands TO anon;
GRANT SELECT ON public.competitor_brands TO authenticated;
GRANT ALL ON public.competitor_brands TO service_role;

ALTER TABLE public.competitor_brands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read competitor brands" ON public.competitor_brands
  FOR SELECT TO anon USING (true);
CREATE POLICY "Auth read competitor brands" ON public.competitor_brands
  FOR SELECT TO authenticated USING (true);

INSERT INTO public.competitor_brands (brand, owner, sort_order) VALUES
('4health', 'Tractor Supply', 1),
('Acana', 'Mars', 2),
('Alpo', 'Nestlé Purina', 3),
('American Journey', 'Chewy', 4),
('Annamaet', 'Annamaet', 5),
('Authority', 'PetSmart', 6),
('AvoDerm', 'Breeder''s Choice', 7),
('Badlands Ranch', 'Badlands Ranch', 8),
('Beneful', 'Nestlé Purina', 9),
('Beyond', 'Nestlé Purina', 10),
('Bil-Jac', 'Bil-Jac', 11),
('Blue Basics', 'General Mills', 12),
('Blue Buffalo', 'General Mills', 13),
('Blue Freedom', 'General Mills', 14),
('Blue Life Protection', 'General Mills', 15),
('Blue Wilderness', 'General Mills', 16),
('California Natural', 'Mars', 17),
('Canidae', 'Canidae', 18),
('Carna4', 'Carna4', 19),
('Castor & Pollux', 'Nestlé Purina', 20),
('Cesar', 'Mars', 21),
('Crave', 'Mars', 22),
('Diamond', 'Diamond', 23),
('Diamond Naturals', 'Diamond', 24),
('Dog Chow', 'Nestlé Purina', 25),
('Dr. Tim''s', 'Dr. Tim''s', 26),
('Eagle Pack', 'WellPet', 27),
('Earthborn Holistic', 'Midwestern', 28),
('Eukanuba', 'Mars', 29),
('Evo', 'Mars', 30),
('Farmina N&D', 'Farmina', 31),
('Farmina Vet Life', 'Farmina', 32),
('Finicky Dog', 'KLN', 33),
('FirstMate', 'FirstMate', 34),
('Freshpet', 'Freshpet', 35),
('Fromm', 'Fromm', 36),
('Fussie Dog', 'Pets Global', 37),
('Gather', 'Petcurean', 38),
('Go! Solutions', 'Petcurean', 39),
('Gravy Train', 'Post', 40),
('Greenies', 'Mars', 41),
('Halo', 'Halo', 42),
('HealthWise', 'Mars', 43),
('Hill''s Healthy Advantage', 'Colgate-Palmolive', 44),
('Hill''s Prescription Diet', 'Colgate-Palmolive', 45),
('Hill''s Science Diet', 'Colgate-Palmolive', 46),
('Holistic Select', 'WellPet', 47),
('Iams', 'Mars', 48),
('Inception', 'Pets Global', 49),
('Innova', 'Mars', 50),
('Instinct', 'Instinct', 51),
('James Wellbeloved', 'Mars', 52),
('Jinx', 'Jinx', 53),
('JustFoodForDogs', 'Independent', 54),
('Kibbles ''n Bits', 'Post', 55),
('Kirkland Signature', 'Costco', 56),
('Lucy Pet', 'Lucy Pet', 57),
('Merrick', 'Nestlé Purina', 58),
('Mighty Dog', 'Nestlé Purina', 59),
('Muenster', 'Muenster', 60),
('Natural Balance', 'Post', 61),
('Nature''s Logic', 'Mid America', 62),
('Nature''s Recipe', 'Post', 63),
('Now Fresh', 'Petcurean', 64),
('Nulo', 'Nulo', 65),
('Nutra-Nuggets', 'Diamond', 66),
('NutriSource', 'KLN', 67),
('Nutro', 'Mars', 68),
('Ollie', 'Ollie', 69),
('Open Farm', 'Open Farm', 70),
('Organix', 'Nestlé Purina', 71),
('Orijen', 'Mars', 72),
('Pedigree', 'Mars', 73),
('Premium Edge', 'Diamond', 74),
('Primal', 'Independent', 75),
('Pro Pac', 'Midwestern', 76),
('PureVita', 'KLN', 77),
('Purina ONE', 'Nestlé Purina', 78),
('Purina Pro Plan', 'Nestlé Purina', 79),
('Rachael Ray Nutrish', 'Post', 80),
('Redbarn', 'Redbarn', 81),
('Retriever', 'Tractor Supply', 82),
('Royal Canin', 'Mars', 83),
('Simply Nourish', 'PetSmart', 84),
('Solid Gold', 'Solid Gold', 85),
('Sportmix', 'Midwestern', 86),
('Spot & Tango', 'Spot & Tango', 87),
('Stella & Chewy''s', 'Independent', 88),
('Sundays', 'Sundays', 89),
('Taste of the Wild', 'Diamond', 90),
('Tender & True', 'Tender & True', 91),
('The Farmer''s Dog', 'Independent', 92),
('The Honest Kitchen', 'The Honest Kitchen', 93),
('Victor', 'Mid America', 94),
('Wag', 'Amazon', 95),
('Wellness', 'WellPet', 96),
('Wellness CORE', 'WellPet', 97),
('WholeHearted', 'Petco', 98),
('Zignature', 'Pets Global', 99),
('Ziwi Peak', 'Ziwi', 100);

-- ---------- 20261126002748_adds_a_bag_price_retail_column_to_the.sql ----------
ALTER TABLE public.food_products
  ADD COLUMN IF NOT EXISTS bag_price_retail numeric DEFAULT 0;

-- Backfill retail bag price from the existing retail_price column so existing
-- rows have a sensible retail value until the admin updates them.
UPDATE public.food_products
SET bag_price_retail = retail_price
WHERE bag_price_retail = 0 AND retail_price > 0;

-- ---------- 20261130231404_adds_a_pending_premium_emails_table.sql ----------
-- pending_premium_emails: records Stripe payments that arrived before the
-- member created their Cloud account. When the webhook can't find a matching
-- auth user by email, it stores the email here instead of silently dropping
-- it. On sign-in (and on every getIsPremium check), the system looks up this
-- table for the member's email and, if found, grants the premium role and
-- records the active subscription — then deletes the pending row.
--
-- This closes the gap where a member pays via Stripe before creating their
-- account: the role was never granted and had to be added manually.
CREATE TABLE IF NOT EXISTS public.pending_premium_emails (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.pending_premium_emails TO service_role;
ALTER TABLE public.pending_premium_emails ENABLE ROW LEVEL SECURITY;
-- No SELECT/INSERT/UPDATE/DELETE policies and no anon/authenticated grants:
-- only the service_role (admin client, used by the webhook + claim logic) can
-- read or write this table. It is internal bookkeeping, never user-facing.

-- ---------- 20261204202143_creates_a_video_submissions_table_where.sql ----------
-- Member-submitted videos pending admin approval.
CREATE TABLE IF NOT EXISTS public.video_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  -- 'youtube' = member pasted a YouTube link; 'upload' = member uploaded a file.
  source_type text NOT NULL CHECK (source_type IN ('youtube', 'upload')),
  -- For youtube submissions: the extracted YouTube video id (11-ish chars).
  youtube_id text,
  -- For upload submissions: the path of the file in the video-submissions bucket.
  storage_path text,
  file_name text,
  file_size bigint,
  mime_type text,
  -- 'pending' (default), 'approved', 'rejected'.
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Helpful indexes.
CREATE INDEX IF NOT EXISTS video_submissions_user_id_idx ON public.video_submissions (user_id);
CREATE INDEX IF NOT EXISTS video_submissions_status_idx ON public.video_submissions (status);
CREATE INDEX IF NOT EXISTS video_submissions_created_at_idx ON public.video_submissions (created_at DESC);

-- updated_at maintenance trigger.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS video_submissions_set_updated_at ON public.video_submissions;
CREATE TRIGGER video_submissions_set_updated_at
  BEFORE UPDATE ON public.video_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Grants: members can read/insert their own; service_role bypasses RLS.
GRANT SELECT, INSERT ON public.video_submissions TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.video_submissions TO service_role;

ALTER TABLE public.video_submissions ENABLE ROW LEVEL SECURITY;

-- Members can read only their own submissions.
CREATE POLICY "Members read own video submissions"
  ON public.video_submissions
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Members can insert submissions scoped to themselves.
CREATE POLICY "Members insert own video submissions"
  ON public.video_submissions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Admins (has_role admin/super_admin) can read, update, and delete any row.
CREATE POLICY "Admins manage all video submissions"
  ON public.video_submissions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Private storage bucket for uploaded member videos.
INSERT INTO storage.buckets (id, name, public)
VALUES ('video-submissions', 'video-submissions', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: members can upload into their own folder and read their own;
-- admins can read and delete any object in the bucket.
CREATE POLICY "Members upload own video submissions"
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'video-submissions'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Members read own video submissions"
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'video-submissions'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin')
    )
  );

CREATE POLICY "Admins delete video submissions"
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'video-submissions'
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  );

-- ---------- 20261205014348_adds_a_separate_user_facing_comment.sql ----------
-- Add a separate user-facing comment column for member video
-- submissions. `admin_notes` stays internal (admin-only); `user_notes` is
-- the message the member sees about the status of their video.
ALTER TABLE public.video_submissions
  ADD COLUMN IF NOT EXISTS user_notes text;

-- Backfill: any existing admin_notes on already-reviewed submissions become
-- the user-facing message so members aren't left without feedback, and clear
-- admin_notes so prior internal comments are no longer exposed to members.
UPDATE public.video_submissions
  SET user_notes = admin_notes
  WHERE user_notes IS NULL AND admin_notes IS NOT NULL;

-- ---------- 20261207232438_copies_the_four_existing_testimonials.sql ----------
INSERT INTO public.video_testimonials (youtube_id, first_name, rating, testimonial, position)
SELECT 'EGPcGAPUMgE', first_name, rating, testimonial, position
FROM public.video_testimonials
WHERE youtube_id = 'o0xcXMqVnt8'
ORDER BY position ASC, created_at ASC;

-- ---------- 20261208012636_copies_the_testimonials_from_video_56.sql ----------
INSERT INTO public.video_testimonials (youtube_id, first_name, rating, testimonial, position)
SELECT 'fJxKc270ncE', first_name, rating, testimonial, position
FROM public.video_testimonials
WHERE youtube_id = 'c8Za0ftw150'
ORDER BY position ASC, created_at ASC;

-- ---------- 20261208035642_adds_contributor_role_for_calculator.sql ----------
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'contributor';

-- ---------- 20261209201603_snapshot_the_rep_s_affiliate_id_onto.sql ----------
-- Hybrid rep-ID snapshot for share links.
--
-- Snapshot the sharing rep's Life's Abundance affiliate id onto each share
-- link at the moment it is minted. New links lock in the id (so clearing the
-- profile field never breaks an already-shared link), while old links — which
-- have no snapshot — keep falling back to the live profile lookup so a member
-- who fixes a *wrong* id retroactively heals every link they've shared.
--
-- A "re-credit my existing links" action (recreditShareLinks) back-fills the
-- snapshot for all of a member's existing links using their current profile
-- id, which is the escape hatch when a member intentionally changed reps and
-- wants the new id applied to old links too.

ALTER TABLE public.share_tokens
  ADD COLUMN IF NOT EXISTS snapshot_affiliate_id text;
ALTER TABLE public.share_bundles
  ADD COLUMN IF NOT EXISTS snapshot_affiliate_id text;

-- Return the snapshot first, falling back to the live profile id for legacy
-- rows that predate the column (or where the snapshot is null/empty). This
-- preserves the self-healing behavior for existing links while making new
-- links deterministic.
DROP FUNCTION IF EXISTS public.resolve_share_token(text);
CREATE OR REPLACE FUNCTION public.resolve_share_token(_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'affiliate_id',
    COALESCE(NULLIF(s.snapshot_affiliate_id, ''), p.affiliate_id)
  )
  FROM public.share_tokens s
  JOIN public.profiles p ON p.id = s.user_id
  WHERE s.token = _token
  LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.resolve_share_token(text) TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.resolve_share_bundle(text);
CREATE OR REPLACE FUNCTION public.resolve_share_bundle(_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'affiliate_id',
    COALESCE(NULLIF(b.snapshot_affiliate_id, ''), p.affiliate_id),
    'video_ids', b.video_ids,
    'title', b.title
  )
  FROM public.share_bundles b
  JOIN public.profiles p ON p.id = b.user_id
  WHERE b.token = _token
  LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.resolve_share_bundle(text) TO anon, authenticated, service_role;

-- ---------- 20261209201617_restore_the_title_field_in_resolve.sql ----------
DROP FUNCTION IF EXISTS public.resolve_share_token(text);
CREATE OR REPLACE FUNCTION public.resolve_share_token(_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'affiliate_id',
    COALESCE(NULLIF(s.snapshot_affiliate_id, ''), p.affiliate_id),
    'title', s.title
  )
  FROM public.share_tokens s
  JOIN public.profiles p ON p.id = s.user_id
  WHERE s.token = _token
  LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.resolve_share_token(text) TO anon, authenticated, service_role;

-- ---------- 20261210161600_adds_a_video_alias_table_so_retired.sql ----------
-- Video aliases: when a library video is replaced with a new YouTube upload,
-- the old ID is recorded here so every old link and stored record still resolves.
CREATE TABLE IF NOT EXISTS public.video_aliases (
  old_id text PRIMARY KEY,
  new_id text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (old_id <> new_id)
);

-- No client grants and no policies: clients reach this table only through the
-- SECURITY DEFINER resolver below. Maintenance writes use service_role.
GRANT ALL ON public.video_aliases TO service_role;
ALTER TABLE public.video_aliases ENABLE ROW LEVEL SECURITY;

-- Public, read-only resolver: given YouTube ids, returns { old_id: new_id } for
-- any that have been replaced. Exposes only video id pairs (already public).
CREATE OR REPLACE FUNCTION public.resolve_video_aliases(_ids text[])
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_object_agg(a.old_id, a.new_id), '{}'::jsonb)
  FROM public.video_aliases a
  WHERE a.old_id = ANY(_ids)
$$;

REVOKE ALL ON FUNCTION public.resolve_video_aliases(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_video_aliases(text[]) TO anon, authenticated, service_role;

-- Maintenance: re-point every stored reference from _old to _new and record the
-- alias. Granted to service_role only (run by the platform when a video is swapped).
CREATE OR REPLACE FUNCTION public.replace_video_id(_old text, _new text, _note text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _old IS NULL OR _new IS NULL OR btrim(_old) = '' OR btrim(_new) = '' OR _old = _new THEN
    RAISE EXCEPTION 'old and new video ids must be different, non-empty values';
  END IF;

  -- Chain-safe: anything already pointing at _old now points at _new.
  UPDATE public.video_aliases SET new_id = _new WHERE new_id = _old;
  INSERT INTO public.video_aliases (old_id, new_id, note)
  VALUES (_old, _new, _note)
  ON CONFLICT (old_id) DO UPDATE SET new_id = EXCLUDED.new_id, note = EXCLUDED.note;

  -- Tables with a unique (user, video) key: drop the old row when the member
  -- already has one for the new id, then move the rest.
  DELETE FROM public.video_reviews o
  WHERE o.youtube_id = _old
    AND EXISTS (SELECT 1 FROM public.video_reviews n WHERE n.youtube_id = _new AND n.user_id = o.user_id);
  UPDATE public.video_reviews SET youtube_id = _new WHERE youtube_id = _old;

  DELETE FROM public.favorites o
  WHERE o.video_id = _old
    AND EXISTS (SELECT 1 FROM public.favorites n
                WHERE n.video_id = _new AND n.user_id = o.user_id AND n.category_badge = o.category_badge);
  UPDATE public.favorites SET video_id = _new WHERE video_id = _old;

  DELETE FROM public.watched_videos o
  WHERE o.video_id = _old
    AND EXISTS (SELECT 1 FROM public.watched_videos n WHERE n.video_id = _new AND n.user_id = o.user_id);
  UPDATE public.watched_videos SET video_id = _new WHERE video_id = _old;

  -- Tables without a unique video key: simple move.
  UPDATE public.video_testimonials SET youtube_id = _new WHERE youtube_id = _old;
  UPDATE public.video_completions SET youtube_id = _new WHERE youtube_id = _old;
  UPDATE public.video_views SET youtube_id = _new WHERE youtube_id = _old;
  UPDATE public.copy_link_clicks SET youtube_id = _new WHERE youtube_id = _old;
  UPDATE public.share_page_events SET youtube_id = _new WHERE youtube_id = _old;
  UPDATE public.share_tokens SET youtube_id = _new WHERE youtube_id = _old;

  -- Bundles hold ordered id lists; swap the id in place so order is preserved.
  UPDATE public.share_bundles SET video_ids = array_replace(video_ids, _old, _new)
  WHERE _old = ANY(video_ids);
END;
$$;

REVOKE ALL ON FUNCTION public.replace_video_id(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_video_id(text, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_video_id(text, text, text) TO service_role;

-- ---------- 20261210173855_create_a_per_admin_admin_comments_table.sql ----------
CREATE TABLE public.video_submission_admin_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.video_submissions(id) ON DELETE CASCADE,
  admin_user_id uuid NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (submission_id, admin_user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_submission_admin_notes TO authenticated;
GRANT ALL ON public.video_submission_admin_notes TO service_role;

ALTER TABLE public.video_submission_admin_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read admin notes" ON public.video_submission_admin_notes
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Admins insert own admin notes" ON public.video_submission_admin_notes
  FOR INSERT TO authenticated
  WITH CHECK (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')));

CREATE POLICY "Admins update own admin notes" ON public.video_submission_admin_notes
  FOR UPDATE TO authenticated
  USING (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')))
  WITH CHECK (admin_user_id = auth.uid());

CREATE POLICY "Admins delete own admin notes" ON public.video_submission_admin_notes
  FOR DELETE TO authenticated
  USING (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')));

-- Migrate existing shared admin notes: attribute them to the reviewing admin.
INSERT INTO public.video_submission_admin_notes (submission_id, admin_user_id, note)
SELECT id, COALESCE(reviewed_by, user_id), admin_notes
FROM public.video_submissions
WHERE admin_notes IS NOT NULL AND btrim(admin_notes) <> ''
  AND COALESCE(reviewed_by, user_id) IS NOT NULL
ON CONFLICT (submission_id, admin_user_id) DO NOTHING;

-- ---------- 20261210174436_per_admin_notes_to_members_on_video.sql ----------
CREATE TABLE public.video_submission_member_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.video_submissions(id) ON DELETE CASCADE,
  admin_user_id uuid NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (submission_id, admin_user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_submission_member_notes TO authenticated;
GRANT ALL ON public.video_submission_member_notes TO service_role;

ALTER TABLE public.video_submission_member_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read member notes" ON public.video_submission_member_notes
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Submitters read notes on own submissions" ON public.video_submission_member_notes
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.video_submissions s
    WHERE s.id = video_submission_member_notes.submission_id
      AND s.user_id = auth.uid()
  ));

CREATE POLICY "Admins insert own member notes" ON public.video_submission_member_notes
  FOR INSERT TO authenticated
  WITH CHECK (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')));

CREATE POLICY "Admins update own member notes" ON public.video_submission_member_notes
  FOR UPDATE TO authenticated
  USING (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')))
  WITH CHECK (admin_user_id = auth.uid());

CREATE POLICY "Admins delete own member notes" ON public.video_submission_member_notes
  FOR DELETE TO authenticated
  USING (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')));

-- Carry over existing single Note to Member values, attributed to the admin who reviewed each video.
INSERT INTO public.video_submission_member_notes (submission_id, admin_user_id, note)
SELECT id, reviewed_by, user_notes
FROM public.video_submissions
WHERE user_notes IS NOT NULL AND btrim(user_notes) <> '' AND reviewed_by IS NOT NULL
ON CONFLICT (submission_id, admin_user_id) DO NOTHING;

-- ---------- 20261210175122_adds_a_notes_seen_at_timestamp_to_the.sql ----------
-- Add a notes_seen_at timestamp to track when the member last viewed
-- their admin notes. Powers the unread badge on the Submit a Video nav.
ALTER TABLE public.video_submissions
  ADD COLUMN IF NOT EXISTS notes_seen_at timestamptz;

-- ---------- 20261212035548_adds_a_private_table_that_stores_saved.sql ----------
-- Saved calculator plans for pet owners who are not members. A plan is a
-- snapshot of the calculator (saved pets + current-brand comparison) keyed by a
-- short, unguessable restore code. The code is the only credential, so the
-- table itself is never exposed: reads and writes go through the two
-- security-definer functions below, which are the only things granted to anon.

create table public.calculator_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days'
);

create index calculator_plans_expires_at_idx
  on public.calculator_plans (expires_at);

grant all on public.calculator_plans to service_role;

alter table public.calculator_plans enable row level security;
-- Intentionally no policies: only the security-definer functions below can
-- read or write this table. An anon caller must know the code to get a plan.

create or replace function public.save_calculator_plan(_payload jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  new_code text;
  i int;
  attempt int := 0;
begin
  if _payload is null or jsonb_typeof(_payload) <> 'object' then
    raise exception 'invalid plan payload';
  end if;
  if length(_payload::text) > 20000 then
    raise exception 'plan payload too large';
  end if;

  loop
    attempt := attempt + 1;
    new_code := '';
    for i in 1..8 loop
      new_code := new_code
        || substr(alphabet, (floor(random() * length(alphabet)) + 1)::int, 1);
    end loop;
    begin
      insert into public.calculator_plans (code, payload)
      values (new_code, _payload);
      return new_code;
    exception when unique_violation then
      if attempt >= 5 then raise; end if;
    end;
  end loop;
end;
$$;

create or replace function public.restore_calculator_plan(_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  result jsonb;
begin
  normalized := upper(regexp_replace(coalesce(_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if length(normalized) <> 8 then
    return null;
  end if;

  select payload into result
    from public.calculator_plans
   where code = normalized
     and expires_at > now();

  if result is null then
    return null;
  end if;

  -- Using a plan keeps it alive: refresh the 90-day window on every restore.
  update public.calculator_plans
     set expires_at = now() + interval '90 days',
         updated_at = now()
   where code = normalized;

  return result;
end;
$$;

revoke execute on function public.save_calculator_plan(jsonb) from public;
revoke execute on function public.restore_calculator_plan(text) from public;
grant execute on function public.save_calculator_plan(jsonb) to anon, authenticated;
grant execute on function public.restore_calculator_plan(text) to anon, authenticated;

-- ---------- 20261212040511_pins_the_search_path_on_the_set_updated.sql ----------
-- Harden set_updated_at: pin its search_path so a caller cannot shadow the
-- functions it resolves. The body only calls now() (pg_catalog, always
-- implicitly searched), so an empty search_path is safe.
ALTER FUNCTION public.set_updated_at() SET search_path = '';

-- Keep it trigger-only: no direct execute for API roles.
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM authenticated;

-- ---------- 20261212041415_adds_a_small_diagnostics_table_that.sql ----------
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

-- ---------- 20261212140549_changes_saved_calculator_plans_so_each.sql ----------
-- One code per plan.
--
-- Saving used to insert a brand-new row (and a brand-new code) on every click,
-- so a printed sheet could carry a code that restored an older snapshot. Now a
-- caller that already holds a code updates that same row in place: the code is
-- unchanged, the payload is refreshed, and the 90-day window restarts.
--
-- The code remains the only credential — exactly as with restore, whoever holds
-- the code can refresh that plan. An unknown or expired code falls through and
-- a fresh code is minted, so a stale code can never hijack another plan.

drop function if exists public.save_calculator_plan(jsonb);

create or replace function public.save_calculator_plan(
  _payload jsonb,
  _code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  normalized text;
  new_code text;
  i int;
  attempt int := 0;
begin
  if _payload is null or jsonb_typeof(_payload) <> 'object' then
    raise exception 'invalid plan payload';
  end if;
  if length(_payload::text) > 20000 then
    raise exception 'plan payload too large';
  end if;

  -- Re-saving a plan whose code the caller already holds updates that plan, so
  -- the code never changes.
  normalized := upper(regexp_replace(coalesce(_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if length(normalized) = 8 then
    update public.calculator_plans
       set payload = _payload,
           updated_at = now(),
           expires_at = now() + interval '90 days'
     where code = normalized
       and expires_at > now();
    if found then
      return jsonb_build_object('code', normalized, 'updated', true);
    end if;
  end if;

  loop
    attempt := attempt + 1;
    new_code := '';
    for i in 1..8 loop
      new_code := new_code
        || substr(alphabet, (floor(random() * length(alphabet)) + 1)::int, 1);
    end loop;
    begin
      insert into public.calculator_plans (code, payload)
      values (new_code, _payload);
      return jsonb_build_object('code', new_code, 'updated', false);
    exception when unique_violation then
      if attempt >= 5 then raise; end if;
    end;
  end loop;
end;
$$;

revoke execute on function public.save_calculator_plan(jsonb, text) from public;
grant execute on function public.save_calculator_plan(jsonb, text) to anon, authenticated;

-- ---------- 20261216152745_adds_a_small_table_that_remembers_when.sql ----------
CREATE TABLE public.video_admin_comment_seen (
  admin_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_admin_comment_seen TO authenticated;
GRANT ALL ON public.video_admin_comment_seen TO service_role;

ALTER TABLE public.video_admin_comment_seen ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read own comment seen marker" ON public.video_admin_comment_seen
  FOR SELECT TO authenticated
  USING (
    admin_user_id = auth.uid()
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  );

CREATE POLICY "Admins insert own comment seen marker" ON public.video_admin_comment_seen
  FOR INSERT TO authenticated
  WITH CHECK (
    admin_user_id = auth.uid()
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  );

CREATE POLICY "Admins update own comment seen marker" ON public.video_admin_comment_seen
  FOR UPDATE TO authenticated
  USING (
    admin_user_id = auth.uid()
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  )
  WITH CHECK (admin_user_id = auth.uid());

-- ---------- 20261216170157_notes_to_member_are_now_a_running.sql ----------
-- Notes to Member become an append-only thread: an admin can send as many
-- notes as they like on a submission, and the member sees every one of them
-- in order. Drop the one-note-per-admin-per-submission constraint so each
-- send inserts a new row instead of overwriting the previous note.
DO $$
DECLARE
  con_name text;
BEGIN
  FOR con_name IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'video_submission_member_notes'
      AND con.contype = 'u'
      AND (
        SELECT array_agg(att.attname::text ORDER BY att.attname::text)
        FROM unnest(con.conkey) AS k(attnum)
        JOIN pg_attribute att
          ON att.attrelid = con.conrelid AND att.attnum = k.attnum
      ) = ARRAY['admin_user_id', 'submission_id']
  LOOP
    EXECUTE format(
      'ALTER TABLE public.video_submission_member_notes DROP CONSTRAINT %I',
      con_name
    );
  END LOOP;
END $$;

-- A submission can now hold many notes, so keep listing them fast.
CREATE INDEX IF NOT EXISTS video_submission_member_notes_submission_created_idx
  ON public.video_submission_member_notes (submission_id, created_at);

-- ---------- 20261217161257_adds_a_small_table_that_stores_the.sql ----------
-- Editable product links for library videos, managed from the Super Admin
-- page. The static map in src/lib/productLinks.ts remains the fallback for any
-- video without a row here, so nothing breaks before a link is edited.
CREATE TABLE public.video_page_links (
  youtube_id text PRIMARY KEY,
  product_url text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

GRANT SELECT ON public.video_page_links TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_page_links TO authenticated;
GRANT ALL ON public.video_page_links TO service_role;

ALTER TABLE public.video_page_links ENABLE ROW LEVEL SECURITY;

-- Public video pages (and their share links) resolve these URLs, so anyone
-- may read them. They are public product pages, not private data.
CREATE POLICY "Video page links are publicly readable"
  ON public.video_page_links
  FOR SELECT TO anon, authenticated
  USING (true);

-- Only the super admin may add, change, or remove a link.
CREATE POLICY "Super admins manage video page links"
  ON public.video_page_links
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE TRIGGER video_page_links_set_updated_at
  BEFORE UPDATE ON public.video_page_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- 20261219004435_adds_a_per_member_default_library.sql ----------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS default_library_category text;

COMMENT ON COLUMN public.profiles.default_library_category IS
  'Member-chosen category the video library opens on. NULL = no default (first category).';

-- ---------- 20261221233725_marks_every_member_reply_that_already.sql ----------
-- The admin "a member replied" badge counts member follow-up replies that the
-- viewing admin has not opened yet. Read markers live in support_reply_reads,
-- keyed by (reply_id, user_id) — the same table members use to mark admin
-- replies read, so each admin's marker is independent.
--
-- The badge is brand new, so every member reply that already exists would
-- otherwise light it up on first load. Treat that history as already read:
-- only replies arriving from now on raise the badge. The per-ticket
-- "N member follow-ups" line in the Support portal still shows the history.
insert into public.support_reply_reads (reply_id, user_id)
select r.id, ur.user_id
from public.support_replies r
cross join public.user_roles ur
where r.author_role = 'user'
  and ur.role in ('admin', 'super_admin')
on conflict (reply_id, user_id) do nothing;

-- ---------- 20261222221759_adds_a_contact_manager_for_members.sql ----------
-- Member contact manager: a member's prospects (contacts) plus a send-history
-- log, and a link from each share token/bundle back to the contact it was
-- sent to. Stats per contact are derived from the existing share_page_events
-- rows for that contact's tokens, so nothing about the current tracking
-- changes.

CREATE TABLE public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL DEFAULT '',
  email text,
  phone text,
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  postal_code text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contacts_user_idx ON public.contacts (user_id, created_at DESC);
-- One contact per email address per member (blank emails are allowed many
-- times over, so a member can save a name-only contact).
CREATE UNIQUE INDEX contacts_user_email_key
  ON public.contacts (user_id, lower(email))
  WHERE email IS NOT NULL AND btrim(email) <> '';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contacts TO authenticated;
GRANT ALL ON public.contacts TO service_role;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own contacts"
  ON public.contacts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Members insert own contacts"
  ON public.contacts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members update own contacts"
  ON public.contacts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members delete own contacts"
  ON public.contacts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TRIGGER contacts_set_updated_at
  BEFORE UPDATE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- What has been sent to a contact, over time. `kind` is open-ended on purpose:
-- today it is 'video' / 'bundle', and later editions add 'calculator',
-- 'feeding_plan', 'article', and so on without a schema change.
CREATE TABLE public.contact_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text,
  share_token text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contact_activity_contact_idx
  ON public.contact_activity (contact_id, occurred_at DESC);
CREATE INDEX contact_activity_user_idx
  ON public.contact_activity (user_id, occurred_at DESC);

GRANT SELECT, INSERT, DELETE ON public.contact_activity TO authenticated;
GRANT ALL ON public.contact_activity TO service_role;
ALTER TABLE public.contact_activity ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own contact activity"
  ON public.contact_activity FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Members insert own contact activity"
  ON public.contact_activity FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members delete own contact activity"
  ON public.contact_activity FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Attribute each share link to the contact it was sent to. ON DELETE SET NULL
-- so removing a contact keeps the link (and its stats) intact.
ALTER TABLE public.share_tokens
  ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL;
ALTER TABLE public.share_bundles
  ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS share_tokens_contact_idx
  ON public.share_tokens (contact_id);
CREATE INDEX IF NOT EXISTS share_bundles_contact_idx
  ON public.share_bundles (contact_id);

-- ---------- 20261223174331_lets_a_share_bundle_carry_shareable.sql ----------
-- Pages library: a share bundle can now carry shareable pages (the Dog Food
-- Advisor Calculator today, blog articles later) alongside videos.
--
-- page_ids holds the ordered page ids from the client-side page catalog
-- (src/lib/library-pages.ts). A bundle may hold up to 4 items total, in any
-- mix of videos and pages, so a page-only bundle (a single shared page) is
-- valid too.

ALTER TABLE public.share_bundles
  ADD COLUMN IF NOT EXISTS page_ids text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.share_bundles
  DROP CONSTRAINT IF EXISTS share_bundles_video_ids_length;
ALTER TABLE public.share_bundles
  DROP CONSTRAINT IF EXISTS share_bundles_items_length;
ALTER TABLE public.share_bundles
  ADD CONSTRAINT share_bundles_items_length
  CHECK (cardinality(video_ids) + cardinality(page_ids) BETWEEN 1 AND 4);

-- Public resolution now also returns the page list so the shared page can
-- render the pages in the bundle. Same shape as before, plus page_ids.
DROP FUNCTION IF EXISTS public.resolve_share_bundle(text);
CREATE OR REPLACE FUNCTION public.resolve_share_bundle(_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'affiliate_id',
    COALESCE(NULLIF(b.snapshot_affiliate_id, ''), p.affiliate_id),
    'video_ids', b.video_ids,
    'page_ids', b.page_ids,
    'title', b.title
  )
  FROM public.share_bundles b
  JOIN public.profiles p ON p.id = b.user_id
  WHERE b.token = _token
  LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.resolve_share_bundle(text) TO anon, authenticated, service_role;

-- ---------- 20261223180157_attaches_named_shares_to_contacts.sql ----------
DO $$
DECLARE
  r record;
  v_contact uuid;
  v_first text;
  v_last text;
BEGIN
  FOR r IN
    SELECT DISTINCT s.user_id, btrim(s.recipient_name) AS name
    FROM (
      SELECT user_id, recipient_name
      FROM public.share_tokens
      WHERE contact_id IS NULL
      UNION ALL
      SELECT user_id, recipient_name
      FROM public.share_bundles
      WHERE contact_id IS NULL
    ) s
    WHERE s.recipient_name IS NOT NULL
      AND btrim(s.recipient_name) <> ''
  LOOP
    SELECT c.id
      INTO v_contact
      FROM public.contacts c
     WHERE c.user_id = r.user_id
       AND lower(btrim(c.first_name || ' ' || btrim(c.last_name))) = lower(r.name)
     LIMIT 1;

    IF v_contact IS NULL THEN
      v_first := split_part(r.name, ' ', 1);
      v_last := NULLIF(btrim(substr(r.name, length(v_first) + 1)), '');
      INSERT INTO public.contacts (user_id, first_name, last_name)
      VALUES (r.user_id, v_first, COALESCE(v_last, ''))
      RETURNING id INTO v_contact;
    END IF;

    UPDATE public.share_tokens
       SET contact_id = v_contact
     WHERE user_id = r.user_id
       AND contact_id IS NULL
       AND recipient_name IS NOT NULL
       AND lower(btrim(recipient_name)) = lower(r.name);

    UPDATE public.share_bundles
       SET contact_id = v_contact
     WHERE user_id = r.user_id
       AND contact_id IS NULL
       AND recipient_name IS NOT NULL
       AND lower(btrim(recipient_name)) = lower(r.name);
  END LOOP;
END $$;

-- ---------- 20261224010122_restores_share_plus_access_for_three.sql ----------
-- A failed card charge is not a cancellation: Stripe keeps the subscription
-- alive and retries the card for days. The payments webhook used to revoke
-- Share Plus on invoice.payment_failed, which locked these paying members out
-- while Stripe was still retrying. The webhook now keeps access until the
-- subscription actually ends, so restore the access it removed.

INSERT INTO public.user_roles (user_id, role)
VALUES
  ('515b489f-1cc7-400e-afd5-754a2bd62497', 'premium'), -- askshirley@sbcglobal.net
  ('fe118370-75f7-4abb-93cb-2a2b2448819b', 'premium'), -- tracy_robinson123@sbcglobal.net
  ('f6da8d09-4d07-4c0b-8bb8-9e9662f22775', 'premium')  -- tagaranch@hotmail.com
ON CONFLICT (user_id, role) DO NOTHING;

UPDATE public.premium_subscriptions
SET status = 'active',
    updated_at = now()
WHERE user_id IN (
  '515b489f-1cc7-400e-afd5-754a2bd62497',
  'fe118370-75f7-4abb-93cb-2a2b2448819b',
  'f6da8d09-4d07-4c0b-8bb8-9e9662f22775'
);

-- ---------- 20261224034835_adds_two_status_flags_to_each_saved.sql ----------
-- Contact status flags for the member contact manager.
--   is_client    -> the prospect bought (shown as a green CLIENT badge)
--   is_field_rep -> the prospect is a Life's Abundance field rep (shown as a
--                   violet REP badge, which supersedes CLIENT)
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS is_client boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_field_rep boolean NOT NULL DEFAULT false;

-- Backfill: a contact whose sent link was already marked purchased is a client,
-- so the existing CLIENT badges survive the move to a contact-level flag.
UPDATE public.contacts c
SET is_client = true
WHERE EXISTS (
    SELECT 1 FROM public.share_tokens t
    WHERE t.contact_id = c.id AND t.purchased
  )
  OR EXISTS (
    SELECT 1 FROM public.share_bundles b
    WHERE b.contact_id = c.id AND b.purchased
  );

CREATE INDEX IF NOT EXISTS contacts_user_status_idx
  ON public.contacts (user_id, is_field_rep, is_client);

-- ---------- 20261224181128_adds_order_tracking_to_each_contact.sql ----------
-- Order tracking for the member contact manager.
--
-- Each contact can carry the order details a member types in (client number,
-- first/last order dates, how many orders, autoship), plus a dated log of the
-- individual orders they record by hand.

ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS client_id text,
  ADD COLUMN IF NOT EXISTS first_order_date date,
  ADD COLUMN IF NOT EXISTS last_order_date date,
  ADD COLUMN IF NOT EXISTS total_orders integer,
  ADD COLUMN IF NOT EXISTS autoship boolean;

-- One row per order a member records for a contact: the date it was placed and
-- the items ordered, as typed.
CREATE TABLE public.contact_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_date date NOT NULL,
  items text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contact_orders_contact_idx
  ON public.contact_orders (contact_id, order_date DESC);
CREATE INDEX contact_orders_user_idx
  ON public.contact_orders (user_id, order_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_orders TO authenticated;
GRANT ALL ON public.contact_orders TO service_role;
ALTER TABLE public.contact_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own contact orders"
  ON public.contact_orders FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Members insert own contact orders"
  ON public.contact_orders FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members update own contact orders"
  ON public.contact_orders FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members delete own contact orders"
  ON public.contact_orders FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ---------- 20261225031154_adds_a_table_that_stores_one_calculator.sql ----------
CREATE TABLE public.contact_calculator_plans (
  contact_id uuid PRIMARY KEY REFERENCES public.contacts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan jsonb NOT NULL,
  updated_by text NOT NULL DEFAULT 'member',
  saved_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contact_calculator_plans_user_idx
  ON public.contact_calculator_plans (user_id, saved_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_calculator_plans TO authenticated;
GRANT ALL ON public.contact_calculator_plans TO service_role;

ALTER TABLE public.contact_calculator_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own contact calculator plans"
  ON public.contact_calculator_plans FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Members insert own contact calculator plans"
  ON public.contact_calculator_plans FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members update own contact calculator plans"
  ON public.contact_calculator_plans FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members delete own contact calculator plans"
  ON public.contact_calculator_plans FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ---------- 20261227005211_lets_the_contact_manager_see_when_a.sql ----------
-- The contact manager shows a badge when a saved prospect is also a Sharing
-- System member — and a stronger one when that member has Share Plus.
--
-- Member emails live in auth.users, which the Data API does not expose, so this
-- read-only directory function is the one way the server can match a contact's
-- email address to an account. It is service-role only: members never call it,
-- and it returns nothing but the id and the lowercased email.
CREATE OR REPLACE FUNCTION public.member_email_directory()
RETURNS TABLE (user_id uuid, email text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id AS user_id, lower(u.email) AS email
  FROM auth.users u
  WHERE u.email IS NOT NULL
    AND length(u.email) > 0
$$;

-- Functions are executable by PUBLIC by default; close that off so only the
-- server (service_role) can read the member directory.
REVOKE ALL ON FUNCTION public.member_email_directory() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.member_email_directory() FROM anon;
REVOKE ALL ON FUNCTION public.member_email_directory() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.member_email_directory() TO service_role;

-- ---------- 20261227195517_contacts_can_now_be_matched_to_a_member.sql ----------
-- A saved contact can be matched to a Sharing System member account two ways:
-- the email address they signed up with, or their Life's Abundance rep ID.
-- The rep ID lives on the member's profile (profiles.affiliate_id), so a
-- contact needs somewhere to hold the rep ID the member types in.
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS rep_id text;

-- The member directory now carries each member's rep ID as well as their
-- email. The return type changes, so the function is replaced rather than
-- redefined in place.
DROP FUNCTION IF EXISTS public.member_email_directory();

CREATE FUNCTION public.member_email_directory()
RETURNS TABLE (user_id uuid, email text, affiliate_id text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id AS user_id,
         lower(u.email) AS email,
         nullif(btrim(p.affiliate_id), '') AS affiliate_id
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
$$;

-- Service-role only: members never call this, and it returns nothing but the
-- id, the lowercased email and the rep ID.
REVOKE ALL ON FUNCTION public.member_email_directory() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.member_email_directory() FROM anon;
REVOKE ALL ON FUNCTION public.member_email_directory() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.member_email_directory() TO service_role;

