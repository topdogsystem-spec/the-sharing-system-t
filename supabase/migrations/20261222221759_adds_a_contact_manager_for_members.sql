-- Member contact manager: a member's prospects (contacts) plus a send-history
-- log, and a link from each share token/bundle back to the contact it was
-- sent to. Stats per contact are derived from the existing share_page_events
-- rows for that contact's tokens, so nothing about the current tracking
-- changes.

CREATE TABLE public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL DEFAULT '',
  email text,
  phone text,
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  postal_code text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contacts_user_idx ON public.contacts (user_id, created_at DESC);
-- One contact per email address per member (blank emails are allowed many
-- times over, so a member can save a name-only contact).
CREATE UNIQUE INDEX contacts_user_email_key
  ON public.contacts (user_id, lower(email))
  WHERE email IS NOT NULL AND btrim(email) <> '';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contacts TO authenticated;
GRANT ALL ON public.contacts TO service_role;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own contacts"
  ON public.contacts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Members insert own contacts"
  ON public.contacts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members update own contacts"
  ON public.contacts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members delete own contacts"
  ON public.contacts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TRIGGER contacts_set_updated_at
  BEFORE UPDATE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- What has been sent to a contact, over time. `kind` is open-ended on purpose:
-- today it is 'video' / 'bundle', and later editions add 'calculator',
-- 'feeding_plan', 'article', and so on without a schema change.
CREATE TABLE public.contact_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text,
  share_token text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contact_activity_contact_idx
  ON public.contact_activity (contact_id, occurred_at DESC);
CREATE INDEX contact_activity_user_idx
  ON public.contact_activity (user_id, occurred_at DESC);

GRANT SELECT, INSERT, DELETE ON public.contact_activity TO authenticated;
GRANT ALL ON public.contact_activity TO service_role;
ALTER TABLE public.contact_activity ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own contact activity"
  ON public.contact_activity FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Members insert own contact activity"
  ON public.contact_activity FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members delete own contact activity"
  ON public.contact_activity FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Attribute each share link to the contact it was sent to. ON DELETE SET NULL
-- so removing a contact keeps the link (and its stats) intact.
ALTER TABLE public.share_tokens
  ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL;
ALTER TABLE public.share_bundles
  ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS share_tokens_contact_idx
  ON public.share_tokens (contact_id);
CREATE INDEX IF NOT EXISTS share_bundles_contact_idx
  ON public.share_bundles (contact_id);