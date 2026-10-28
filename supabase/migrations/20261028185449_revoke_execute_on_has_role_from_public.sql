-- has_role is called from RLS policies scoped TO authenticated, so
-- authenticated must retain EXECUTE. Revoke the broader grants.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;