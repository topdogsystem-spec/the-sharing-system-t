-- A saved contact can be matched to a Sharing System member account two ways:
-- the email address they signed up with, or their Life's Abundance rep ID.
-- The rep ID lives on the member's profile (profiles.affiliate_id), so a
-- contact needs somewhere to hold the rep ID the member types in.
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS rep_id text;

-- The member directory now carries each member's rep ID as well as their
-- email. The return type changes, so the function is replaced rather than
-- redefined in place.
DROP FUNCTION IF EXISTS public.member_email_directory();

CREATE FUNCTION public.member_email_directory()
RETURNS TABLE (user_id uuid, email text, affiliate_id text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id AS user_id,
         lower(u.email) AS email,
         nullif(btrim(p.affiliate_id), '') AS affiliate_id
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
$$;

-- Service-role only: members never call this, and it returns nothing but the
-- id, the lowercased email and the rep ID.
REVOKE ALL ON FUNCTION public.member_email_directory() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.member_email_directory() FROM anon;
REVOKE ALL ON FUNCTION public.member_email_directory() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.member_email_directory() TO service_role;