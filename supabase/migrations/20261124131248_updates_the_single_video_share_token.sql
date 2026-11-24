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