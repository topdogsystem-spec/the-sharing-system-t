-- Which kind of device opened a shared page ("mobile" / "tablet" / "desktop" /
-- "unknown"), recorded from the request's user agent when the event is written.
-- Null on rows written before device tracking started.
ALTER TABLE public.share_page_events
  ADD COLUMN IF NOT EXISTS device text;

ALTER TABLE public.share_page_events
  DROP CONSTRAINT IF EXISTS share_page_events_device_check;

ALTER TABLE public.share_page_events
  ADD CONSTRAINT share_page_events_device_check
  CHECK (device IS NULL OR device IN ('mobile', 'tablet', 'desktop', 'unknown'));

COMMENT ON COLUMN public.share_page_events.device IS
  'Device kind the visitor used, derived from the request user agent. Null on events recorded before this column existed.';