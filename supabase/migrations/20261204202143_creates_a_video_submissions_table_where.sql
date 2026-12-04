-- Member-submitted videos pending admin approval.
CREATE TABLE IF NOT EXISTS public.video_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  -- 'youtube' = member pasted a YouTube link; 'upload' = member uploaded a file.
  source_type text NOT NULL CHECK (source_type IN ('youtube', 'upload')),
  -- For youtube submissions: the extracted YouTube video id (11-ish chars).
  youtube_id text,
  -- For upload submissions: the path of the file in the video-submissions bucket.
  storage_path text,
  file_name text,
  file_size bigint,
  mime_type text,
  -- 'pending' (default), 'approved', 'rejected'.
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Helpful indexes.
CREATE INDEX IF NOT EXISTS video_submissions_user_id_idx ON public.video_submissions (user_id);
CREATE INDEX IF NOT EXISTS video_submissions_status_idx ON public.video_submissions (status);
CREATE INDEX IF NOT EXISTS video_submissions_created_at_idx ON public.video_submissions (created_at DESC);

-- updated_at maintenance trigger.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS video_submissions_set_updated_at ON public.video_submissions;
CREATE TRIGGER video_submissions_set_updated_at
  BEFORE UPDATE ON public.video_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Grants: members can read/insert their own; service_role bypasses RLS.
GRANT SELECT, INSERT ON public.video_submissions TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.video_submissions TO service_role;

ALTER TABLE public.video_submissions ENABLE ROW LEVEL SECURITY;

-- Members can read only their own submissions.
CREATE POLICY "Members read own video submissions"
  ON public.video_submissions
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Members can insert submissions scoped to themselves.
CREATE POLICY "Members insert own video submissions"
  ON public.video_submissions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Admins (has_role admin/super_admin) can read, update, and delete any row.
CREATE POLICY "Admins manage all video submissions"
  ON public.video_submissions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Private storage bucket for uploaded member videos.
INSERT INTO storage.buckets (id, name, public)
VALUES ('video-submissions', 'video-submissions', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: members can upload into their own folder and read their own;
-- admins can read and delete any object in the bucket.
CREATE POLICY "Members upload own video submissions"
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'video-submissions'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Members read own video submissions"
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'video-submissions'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin')
    )
  );

CREATE POLICY "Admins delete video submissions"
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'video-submissions'
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  );