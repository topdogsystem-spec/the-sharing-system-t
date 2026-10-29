-- Grant Judy Bishop and Regina Saunders the admin role.
INSERT INTO public.user_roles (user_id, role)
VALUES
  ('482d8d00-e660-429a-a364-361d7f9e9dea', 'admin'),
  ('ec6d117f-5f41-4feb-965b-b7794046c129', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;