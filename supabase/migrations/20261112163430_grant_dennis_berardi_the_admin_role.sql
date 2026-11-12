-- Grant Dennis Berardi the admin role.
INSERT INTO public.user_roles (user_id, role)
VALUES ('622e7fca-563a-480a-b9b0-7c0090a1ab06', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;