CREATE TABLE public.video_submission_member_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.video_submissions(id) ON DELETE CASCADE,
  admin_user_id uuid NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (submission_id, admin_user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_submission_member_notes TO authenticated;
GRANT ALL ON public.video_submission_member_notes TO service_role;

ALTER TABLE public.video_submission_member_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read member notes" ON public.video_submission_member_notes
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Submitters read notes on own submissions" ON public.video_submission_member_notes
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.video_submissions s
    WHERE s.id = video_submission_member_notes.submission_id
      AND s.user_id = auth.uid()
  ));

CREATE POLICY "Admins insert own member notes" ON public.video_submission_member_notes
  FOR INSERT TO authenticated
  WITH CHECK (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')));

CREATE POLICY "Admins update own member notes" ON public.video_submission_member_notes
  FOR UPDATE TO authenticated
  USING (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')))
  WITH CHECK (admin_user_id = auth.uid());

CREATE POLICY "Admins delete own member notes" ON public.video_submission_member_notes
  FOR DELETE TO authenticated
  USING (admin_user_id = auth.uid() AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')));

-- Carry over existing single Note to Member values, attributed to the admin who reviewed each video.
INSERT INTO public.video_submission_member_notes (submission_id, admin_user_id, note)
SELECT id, reviewed_by, user_notes
FROM public.video_submissions
WHERE user_notes IS NOT NULL AND btrim(user_notes) <> '' AND reviewed_by IS NOT NULL
ON CONFLICT (submission_id, admin_user_id) DO NOTHING;