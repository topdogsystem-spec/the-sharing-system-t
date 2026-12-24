-- A failed card charge is not a cancellation: Stripe keeps the subscription
-- alive and retries the card for days. The payments webhook used to revoke
-- Share Plus on invoice.payment_failed, which locked these paying members out
-- while Stripe was still retrying. The webhook now keeps access until the
-- subscription actually ends, so restore the access it removed.

INSERT INTO public.user_roles (user_id, role)
VALUES
  ('515b489f-1cc7-400e-afd5-754a2bd62497', 'premium'), -- askshirley@sbcglobal.net
  ('fe118370-75f7-4abb-93cb-2a2b2448819b', 'premium'), -- tracy_robinson123@sbcglobal.net
  ('f6da8d09-4d07-4c0b-8bb8-9e9662f22775', 'premium')  -- tagaranch@hotmail.com
ON CONFLICT (user_id, role) DO NOTHING;

UPDATE public.premium_subscriptions
SET status = 'active',
    updated_at = now()
WHERE user_id IN (
  '515b489f-1cc7-400e-afd5-754a2bd62497',
  'fe118370-75f7-4abb-93cb-2a2b2448819b',
  'f6da8d09-4d07-4c0b-8bb8-9e9662f22775'
);