-- Add a separate user-facing comment column for member video
-- submissions. `admin_notes` stays internal (admin-only); `user_notes` is
-- the message the member sees about the status of their video.
ALTER TABLE public.video_submissions
  ADD COLUMN IF NOT EXISTS user_notes text;

-- Backfill: any existing admin_notes on already-reviewed submissions become
-- the user-facing message so members aren't left without feedback, and clear
-- admin_notes so prior internal comments are no longer exposed to members.
UPDATE public.video_submissions
  SET user_notes = admin_notes
  WHERE user_notes IS NULL AND admin_notes IS NOT NULL;