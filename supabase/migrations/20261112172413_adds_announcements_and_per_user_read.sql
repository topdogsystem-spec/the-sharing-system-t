-- Announcements table (admin-authored messages shown to members)
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Per-user read tracking (which announcements each member has seen)
CREATE TABLE IF NOT EXISTS public.announcement_reads (
  announcement_id uuid NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

-- Grants: members can read announcements + their own reads; admins can manage everything
GRANT SELECT ON public.announcements TO authenticated;
GRANT SELECT ON public.announcement_reads TO authenticated;
GRANT ALL ON public.announcements TO service_role;
GRANT ALL ON public.announcement_reads TO service_role;

-- RLS: announcements visible to all signed-in members
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can read announcements"
  ON public.announcements FOR SELECT TO authenticated USING (true);

-- RLS: members can only see their own read records
ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own announcement reads"
  ON public.announcement_reads FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Members insert own announcement read"
  ON public.announcement_reads FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Admins can manage announcements (service_role handles admin writes via server fns)
-- Admin UI uses requireSupabaseAuth + has_role check, so no direct admin RLS needed here.

-- Helpful index for the unread query
CREATE INDEX IF NOT EXISTS announcement_reads_user_id_idx ON public.announcement_reads(user_id);