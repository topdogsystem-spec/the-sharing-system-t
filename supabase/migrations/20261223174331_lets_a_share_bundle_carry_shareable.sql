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