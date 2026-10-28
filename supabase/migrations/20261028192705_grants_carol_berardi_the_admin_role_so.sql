-- Grant Carol Berardi the admin role.
INSERT INTO public.user_roles (user_id, role)
VALUES ('550d7634-4315-4b65-9d25-f0c5ed0d6159', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;