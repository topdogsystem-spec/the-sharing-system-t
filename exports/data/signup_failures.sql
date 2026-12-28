-- signup_failures (1 rows)
INSERT INTO public.signup_failures (id, email, error_message, error_code, error_status, user_agent, created_at) VALUES
('0f20a07e-ad64-4a02-a8bc-8f609fd3207e', 'Purewitherin@outlook.com', 'Password is known to be weak and easy to guess, please choose a different one.', 'weak_password', 422, 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', '2026-12-23T00:21:31.929359+00:00')
ON CONFLICT DO NOTHING;
