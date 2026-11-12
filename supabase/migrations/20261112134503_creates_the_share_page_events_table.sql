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