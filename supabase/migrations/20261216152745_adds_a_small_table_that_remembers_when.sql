CREATE TABLE public.video_admin_comment_seen (
  admin_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_admin_comment_seen TO authenticated;
GRANT ALL ON public.video_admin_comment_seen TO service_role;

ALTER TABLE public.video_admin_comment_seen ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read own comment seen marker" ON public.video_admin_comment_seen
  FOR SELECT TO authenticated
  USING (
    admin_user_id = auth.uid()
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  );

CREATE POLICY "Admins insert own comment seen marker" ON public.video_admin_comment_seen
  FOR INSERT TO authenticated
  WITH CHECK (
    admin_user_id = auth.uid()
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  );

CREATE POLICY "Admins update own comment seen marker" ON public.video_admin_comment_seen
  FOR UPDATE TO authenticated
  USING (
    admin_user_id = auth.uid()
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  )
  WITH CHECK (admin_user_id = auth.uid());