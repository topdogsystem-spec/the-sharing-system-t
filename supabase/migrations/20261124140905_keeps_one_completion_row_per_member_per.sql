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