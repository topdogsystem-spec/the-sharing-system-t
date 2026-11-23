-- Remove duplicate COMPLETION events per visitor+token+video, keeping only
-- the earliest row in each group. Views are intentionally NOT deduped —
-- every visit/refresh should count toward the page-view total. Only
-- completions are deduped so the completion count stays stable and the
-- watched percentage (completions ÷ unique viewers) cannot change on refresh.
WITH ranked AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY share_token, event_type,
                   COALESCE(youtube_id, '00000000-null-sentinel'), visitor_id
      ORDER BY occurred_at ASC, id ASC
    ) AS rn
  FROM public.share_page_events
  WHERE event_type = 'completion'
    AND visitor_id IS NOT NULL
)
DELETE FROM public.share_page_events
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- Drop the old unique index that deduped BOTH views and completions. We now
-- want views to insert on every refresh, so the index must only constrain
-- completions.
DROP INDEX IF EXISTS public.idx_share_events_dedup;

-- Atomic dedup for completions only: two concurrent completion requests
-- for the same visitor+token+video cannot both insert. Views are never
-- constrained here, so every refresh adds a new view row as intended.
CREATE UNIQUE INDEX IF NOT EXISTS idx_share_events_completion_dedup
ON public.share_page_events (share_token, event_type, youtube_id, visitor_id)
WHERE event_type = 'completion' AND visitor_id IS NOT NULL;