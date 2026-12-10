-- Add a notes_seen_at timestamp to track when the member last viewed
-- their admin notes. Powers the unread badge on the Submit a Video nav.
ALTER TABLE public.video_submissions
  ADD COLUMN IF NOT EXISTS notes_seen_at timestamptz;