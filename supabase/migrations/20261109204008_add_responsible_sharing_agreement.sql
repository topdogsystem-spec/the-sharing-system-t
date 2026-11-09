-- Records each member's electronic acceptance of the Responsible Sharing
-- Agreement. One row per user per agreement version, so re-acceptance can
-- be required later if the agreement is updated.
CREATE TABLE public.agreement_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  agreement_version text NOT NULL DEFAULT '1',
  accepted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, agreement_version)
);

GRANT SELECT, INSERT ON public.agreement_acceptances TO authenticated;
GRANT ALL ON public.agreement_acceptances TO service_role;

ALTER TABLE public.agreement_acceptances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own agreement acceptances"
  ON public.agreement_acceptances
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own agreement acceptance"
  ON public.agreement_acceptances
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);