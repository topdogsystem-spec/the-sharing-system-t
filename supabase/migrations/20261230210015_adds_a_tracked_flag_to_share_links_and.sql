-- A share link is "tracked" when the member wants it counted in Videos Sent.
-- Answering "No thanks" to "Add this person to your contacts?" marks the link
-- untracked: the link keeps working for the person who received it, but it no
-- longer appears in the member's Videos Sent list or its totals.
ALTER TABLE public.share_tokens
  ADD COLUMN IF NOT EXISTS tracked boolean NOT NULL DEFAULT true;

ALTER TABLE public.share_bundles
  ADD COLUMN IF NOT EXISTS tracked boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.share_tokens.tracked IS
  'False when the member declined to save the recipient as a contact, so the send stays out of Videos Sent.';
COMMENT ON COLUMN public.share_bundles.tracked IS
  'False when the member declined to save the recipient as a contact, so the send stays out of Videos Sent.';