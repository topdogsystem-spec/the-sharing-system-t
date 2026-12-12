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