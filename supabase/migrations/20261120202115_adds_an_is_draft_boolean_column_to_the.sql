-- Add an is_draft flag so admins can save announcement progress without
-- publishing to members. Drafts are hidden from the member notification center.
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS is_draft boolean NOT NULL DEFAULT false;

-- Existing rows are published (already visible to members).
UPDATE public.announcements SET is_draft = false WHERE is_draft IS NULL;