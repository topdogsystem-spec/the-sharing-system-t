CREATE TABLE public.contact_calculator_plans (
  contact_id uuid PRIMARY KEY REFERENCES public.contacts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan jsonb NOT NULL,
  updated_by text NOT NULL DEFAULT 'member',
  saved_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contact_calculator_plans_user_idx
  ON public.contact_calculator_plans (user_id, saved_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_calculator_plans TO authenticated;
GRANT ALL ON public.contact_calculator_plans TO service_role;

ALTER TABLE public.contact_calculator_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own contact calculator plans"
  ON public.contact_calculator_plans FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Members insert own contact calculator plans"
  ON public.contact_calculator_plans FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members update own contact calculator plans"
  ON public.contact_calculator_plans FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members delete own contact calculator plans"
  ON public.contact_calculator_plans FOR DELETE TO authenticated
  USING (auth.uid() = user_id);