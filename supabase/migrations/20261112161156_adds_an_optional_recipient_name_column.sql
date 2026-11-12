-- Add an optional recipient_name to share_tokens and share_bundles so a rep
-- can tag a share link with the person they're sharing it with. The name is
-- visible only to that rep (RLS) and admins — never shown to the prospect or
-- on the public page. It lets the rep see, on their My Share Stats dashboard,
-- which specific contacts are engaging with each shared video page.

ALTER TABLE public.share_tokens  ADD COLUMN IF NOT EXISTS recipient_name text;
ALTER TABLE public.share_bundles ADD COLUMN IF NOT EXISTS recipient_name text;

GRANT UPDATE ON public.share_tokens  TO authenticated;
GRANT UPDATE ON public.share_bundles TO authenticated;

CREATE POLICY "Admins update own share tokens"
  ON public.share_tokens FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins update own share bundles"
  ON public.share_bundles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));