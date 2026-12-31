ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS plan_printed_at timestamptz;

COMMENT ON COLUMN public.contacts.plan_printed_at IS
  'When the contact''s feeding plan was last printed (member or prospect), or null if never printed.';