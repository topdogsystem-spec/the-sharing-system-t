-- RLS policies on storage.objects so admins can upload images to the
-- public "announcements" bucket and any signed-in member can read them.
-- The bucket is public, so anon reads already work; these policies cover
-- authenticated uploads (admin-only) and explicit authenticated reads.

CREATE POLICY "Anyone can read announcement images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'announcements');

CREATE POLICY "Admins can upload announcement images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'announcements'
    AND public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Admins can delete announcement images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'announcements'
    AND public.has_role(auth.uid(), 'admin')
  );