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