DELETE FROM public.share_page_events e
WHERE e.event_type IN ('view', 'completion')
  AND e.visitor_id IS NOT NULL
  AND e.id <> (
    SELECT sub.id
    FROM public.share_page_events sub
    WHERE sub.user_id = e.user_id
      AND sub.share_token = e.share_token
      AND sub.visitor_id = e.visitor_id
      AND sub.event_type = e.event_type
      AND (sub.youtube_id IS NOT DISTINCT FROM e.youtube_id)
    ORDER BY sub.occurred_at ASC
    LIMIT 1
  );