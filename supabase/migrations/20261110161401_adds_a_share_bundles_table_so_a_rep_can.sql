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