-- Backfill sign_in_events from the historical sign-in data Cloud already
-- records per user in auth.users. No auth schema data is changed; we only
-- read from it.
--
-- Each member gets a sign-in event at their account creation time (their
-- initial sign-up doubles as their first sign-in).
INSERT INTO public.sign_in_events (user_id, occurred_at)
SELECT id, created_at
FROM auth.users
WHERE created_at IS NOT NULL;

-- Members who have signed in again since signing up get a second event at
-- their most recent sign-in time. auth.users only retains the *last*
-- sign-in time (intermediate sign-ins are overwritten), so this is the
-- best available reconstruction of returning-member activity.
INSERT INTO public.sign_in_events (user_id, occurred_at)
SELECT id, last_sign_in_at
FROM auth.users
WHERE last_sign_in_at IS NOT NULL
  AND last_sign_in_at <> created_at;