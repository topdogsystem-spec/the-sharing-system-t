-- Contact status flags for the member contact manager.
--   is_client    -> the prospect bought (shown as a green CLIENT badge)
--   is_field_rep -> the prospect is a Life's Abundance field rep (shown as a
--                   violet REP badge, which supersedes CLIENT)
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS is_client boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_field_rep boolean NOT NULL DEFAULT false;

-- Backfill: a contact whose sent link was already marked purchased is a client,
-- so the existing CLIENT badges survive the move to a contact-level flag.
UPDATE public.contacts c
SET is_client = true
WHERE EXISTS (
    SELECT 1 FROM public.share_tokens t
    WHERE t.contact_id = c.id AND t.purchased
  )
  OR EXISTS (
    SELECT 1 FROM public.share_bundles b
    WHERE b.contact_id = c.id AND b.purchased
  );

CREATE INDEX IF NOT EXISTS contacts_user_status_idx
  ON public.contacts (user_id, is_field_rep, is_client);