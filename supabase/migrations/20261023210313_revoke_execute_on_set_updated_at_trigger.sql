-- set_updated_at is only invoked by a trigger, not by users. Revoke direct
-- execution from PUBLIC/anon/authenticated so it cannot be called directly.
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM authenticated;