-- pending_premium_emails: records Stripe payments that arrived before the
-- member created their Cloud account. When the webhook can't find a matching
-- auth user by email, it stores the email here instead of silently dropping
-- it. On sign-in (and on every getIsPremium check), the system looks up this
-- table for the member's email and, if found, grants the premium role and
-- records the active subscription — then deletes the pending row.
--
-- This closes the gap where a member pays via Stripe before creating their
-- account: the role was never granted and had to be added manually.
CREATE TABLE IF NOT EXISTS public.pending_premium_emails (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.pending_premium_emails TO service_role;
ALTER TABLE public.pending_premium_emails ENABLE ROW LEVEL SECURITY;
-- No SELECT/INSERT/UPDATE/DELETE policies and no anon/authenticated grants:
-- only the service_role (admin client, used by the webhook + claim logic) can
-- read or write this table. It is internal bookkeeping, never user-facing.