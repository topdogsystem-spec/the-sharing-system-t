ALTER TABLE public.share_page_events
  DROP CONSTRAINT IF EXISTS share_page_events_event_type_check;
ALTER TABLE public.share_page_events
  ADD CONSTRAINT share_page_events_event_type_check
  CHECK (event_type IN ('view', 'buy_click', 'completion', 'learn_more'));