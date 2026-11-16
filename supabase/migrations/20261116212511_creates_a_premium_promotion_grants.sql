-- Promotional premium grants: members who watch every distinct video in the
-- library during the 7-day promotional window (2026-11-16 -> 2026-11-23) get
-- 30 days of Share Plus (premium) access for free. After 30 days the grant
-- expires and the premium role is revoked (unless the member has since
-- subscribed via the payments webhook). One row per user.
CREATE TABLE IF NOT EXISTS public.premium_promotion_grants (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (user_id)
);

GRANT SELECT ON public.premium_promotion_grants TO authenticated;
GRANT ALL ON public.premium_promotion_grants TO service_role;
ALTER TABLE public.premium_promotion_grants ENABLE ROW LEVEL SECURITY;

-- Members can read their own promotion grant (to check their status).
CREATE POLICY "Users read own promotion grant"
  ON public.premium_promotion_grants FOR SELECT TO authenticated
  USING (auth.uid() = user_id);