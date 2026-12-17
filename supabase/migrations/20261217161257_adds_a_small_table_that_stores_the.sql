-- Editable product links for library videos, managed from the Super Admin
-- page. The static map in src/lib/productLinks.ts remains the fallback for any
-- video without a row here, so nothing breaks before a link is edited.
CREATE TABLE public.video_page_links (
  youtube_id text PRIMARY KEY,
  product_url text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

GRANT SELECT ON public.video_page_links TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_page_links TO authenticated;
GRANT ALL ON public.video_page_links TO service_role;

ALTER TABLE public.video_page_links ENABLE ROW LEVEL SECURITY;

-- Public video pages (and their share links) resolve these URLs, so anyone
-- may read them. They are public product pages, not private data.
CREATE POLICY "Video page links are publicly readable"
  ON public.video_page_links
  FOR SELECT TO anon, authenticated
  USING (true);

-- Only the super admin may add, change, or remove a link.
CREATE POLICY "Super admins manage video page links"
  ON public.video_page_links
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE TRIGGER video_page_links_set_updated_at
  BEFORE UPDATE ON public.video_page_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();