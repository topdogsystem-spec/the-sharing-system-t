-- Track premium subscription status per member so the admin dashboard can
-- distinguish "never subscribed" from "canceled". The webhook upserts a row
-- here on subscribe (status='active') and on cancel (status='canceled').
-- The premium *role* in user_roles still gates feature access; this table
-- only records history/status for reporting.
CREATE TABLE IF NOT EXISTS public.premium_subscriptions (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.premium_subscriptions TO authenticated;
GRANT ALL ON public.premium_subscriptions TO service_role;
ALTER TABLE public.premium_subscriptions ENABLE ROW LEVEL SECURITY;

-- Members can read their own subscription status.
CREATE POLICY "Users read own premium subscription"
  ON public.premium_subscriptions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Backfill: any member who currently has the premium role is 'active'.
INSERT INTO public.premium_subscriptions (user_id, email, status)
SELECT ur.user_id, COALESCE(u.email, ''), 'active'
FROM public.user_roles ur
LEFT JOIN auth.users u ON u.id = ur.user_id
WHERE ur.role = 'premium'
ON CONFLICT (user_id) DO NOTHING;