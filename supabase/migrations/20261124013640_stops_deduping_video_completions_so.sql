-- Track every watch session (including partial watches and re-watches)
-- instead of deduping completions to one-per-visitor. Each completion row
-- now carries the fraction of the video actually watched (watch_pct), and
-- the dashboard computes the watched % as the average watch_pct across all
-- sessions — so a partial watch lowers it and a re-watch adds another data
-- point. Dropping this index lets multiple completion rows per visitor
-- coexist.
DROP INDEX IF EXISTS public.idx_share_events_completion_dedup;