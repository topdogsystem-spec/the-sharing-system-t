-- Per-user announcement dismissals (member "deletes" a message from their
-- own notification center without affecting other users' views).
CREATE TABLE IF NOT EXISTS public.announcement_dismissals (
  announcement_id uuid NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dismissed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

-- Grants: members can read + insert their own dismissals; service_role manages all.
GRANT SELECT, INSERT ON public.announcement_dismissals TO authenticated;
GRANT ALL ON public.announcement_dismissals TO service_role;

-- RLS: members can only see and create their own dismissal records.
ALTER TABLE public.announcement_dismissals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own dismissals"
  ON public.announcement_dismissals FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Members insert own dismissals"
  ON public.announcement_dismissals FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Helpful index for the per-user dismissal lookup.
CREATE INDEX IF NOT EXISTS announcement_dismissals_user_id_idx
  ON public.announcement_dismissals(user_id);