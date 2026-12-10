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