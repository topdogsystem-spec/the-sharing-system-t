-- Remove all duplicate view/completion events per visitor+token+video,
-- keeping only the earliest row in each group. COALESCE maps NULL
-- youtube_id to a sentinel so rows with NULL youtube_id are grouped too.
WITH ranked AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY share_token, event_type,
                   COALESCE(youtube_id, '00000000-null-sentinel'), visitor_id
      ORDER BY occurred_at ASC, id ASC
    ) AS rn
  FROM public.share_page_events
  WHERE event_type IN ('view', 'completion')
    AND visitor_id IS NOT NULL
)
DELETE FROM public.share_page_events
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- Atomic dedup: a unique partial index so two concurrent requests
-- can never both insert a view/completion for the same visitor+token+video.
-- Only applies to view & completion events with a real visitor_id;
-- buy_click and learn_more are never deduped (multiple clicks are a real signal).
CREATE UNIQUE INDEX IF NOT EXISTS idx_share_events_dedup
ON public.share_page_events (share_token, event_type, youtube_id, visitor_id)
WHERE event_type IN ('view', 'completion') AND visitor_id IS NOT NULL;