-- The contact manager shows a badge when a saved prospect is also a Sharing
-- System member — and a stronger one when that member has Share Plus.
--
-- Member emails live in auth.users, which the Data API does not expose, so this
-- read-only directory function is the one way the server can match a contact's
-- email address to an account. It is service-role only: members never call it,
-- and it returns nothing but the id and the lowercased email.
CREATE OR REPLACE FUNCTION public.member_email_directory()
RETURNS TABLE (user_id uuid, email text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id AS user_id, lower(u.email) AS email
  FROM auth.users u
  WHERE u.email IS NOT NULL
    AND length(u.email) > 0
$$;

-- Functions are executable by PUBLIC by default; close that off so only the
-- server (service_role) can read the member directory.
REVOKE ALL ON FUNCTION public.member_email_directory() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.member_email_directory() FROM anon;
REVOKE ALL ON FUNCTION public.member_email_directory() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.member_email_directory() TO service_role;