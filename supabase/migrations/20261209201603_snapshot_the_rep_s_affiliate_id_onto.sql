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