CREATE TABLE public.video_submission_admin_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.video_submissions(id) ON DELETE CASCADE,
  admin_user_id uuid NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (submission_id, admin_user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_submission_admin_notes TO authenticated;
GRANT ALL ON public.video_submission_admin_notes TO service_role;

ALTER TABLE public.video_submission_admin_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read admin notes" ON public.video_submission_admin_notes
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Admins insert own admin notes" ON public.video_submission_admin_notes
  FOR INSERT TO authenticated
  WITH CHECK (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')));

CREATE POLICY "Admins update own admin notes" ON public.video_submission_admin_notes
  FOR UPDATE TO authenticated
  USING (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')))
  WITH CHECK (admin_user_id = auth.uid());

CREATE POLICY "Admins delete own admin notes" ON public.video_submission_admin_notes
  FOR DELETE TO authenticated
  USING (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')));

-- Migrate existing shared admin notes: attribute them to the reviewing admin.
INSERT INTO public.video_submission_admin_notes (submission_id, admin_user_id, note)
SELECT id, COALESCE(reviewed_by, user_id), admin_notes
FROM public.video_submissions
WHERE admin_notes IS NOT NULL AND btrim(admin_notes) <> ''
  AND COALESCE(reviewed_by, user_id) IS NOT NULL
ON CONFLICT (submission_id, admin_user_id) DO NOTHING;