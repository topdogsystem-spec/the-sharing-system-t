-- Adds a manual 'purchased' flag to each share link (single-video token and
-- multi-video bundle) so a rep can record that the recipient became a customer.
-- Drives a customer-conversion stat on My Sharing Stats: purchased links /
-- total links. The rep ticks the box themselves; it is not set by the storefront.

ALTER TABLE public.share_tokens
  ADD COLUMN IF NOT EXISTS purchased boolean NOT NULL DEFAULT false;

ALTER TABLE public.share_bundles
  ADD COLUMN IF NOT EXISTS purchased boolean NOT NULL DEFAULT false;

-- Allow the owner to toggle their own link's purchased flag from the browser.
GRANT UPDATE ON public.share_tokens TO authenticated;
GRANT UPDATE ON public.share_bundles TO authenticated;

CREATE POLICY "Members update own share tokens purchased"
  ON public.share_tokens FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members update own share bundles purchased"
  ON public.share_bundles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);