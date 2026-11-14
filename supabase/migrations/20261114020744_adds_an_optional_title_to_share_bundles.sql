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