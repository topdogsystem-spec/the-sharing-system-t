-- Harden set_updated_at: pin its search_path so a caller cannot shadow the
-- functions it resolves. The body only calls now() (pg_catalog, always
-- implicitly searched), so an empty search_path is safe.
ALTER FUNCTION public.set_updated_at() SET search_path = '';

-- Keep it trigger-only: no direct execute for API roles.
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM authenticated;