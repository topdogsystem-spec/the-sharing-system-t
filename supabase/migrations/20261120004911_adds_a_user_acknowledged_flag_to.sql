ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS user_acknowledged boolean NOT NULL DEFAULT false;