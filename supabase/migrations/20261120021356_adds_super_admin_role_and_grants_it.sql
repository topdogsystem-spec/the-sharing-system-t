-- Add a new super_admin role to the app_role enum.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';

-- Make has_role treat super_admin as satisfying any admin check, so all
-- existing RLS policies that use has_role(... 'admin') keep working for the
-- super_admin without needing to touch every policy.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
  OR (
    _role = 'admin'
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role = 'super_admin'
    )
  );
$function$;

-- Grant super_admin to the owner (mow_man33@hotmail.com).
INSERT INTO public.user_roles (user_id, role)
VALUES ('29cbf2e1-6bd2-45e5-89b0-a7ced7061225', 'super_admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- user_roles grants: authenticated can read their own rows, service_role full.
-- (Already granted by earlier migrations; restate for safety.)
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;