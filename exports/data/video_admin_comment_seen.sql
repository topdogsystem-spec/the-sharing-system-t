-- video_admin_comment_seen (5 rows)
INSERT INTO public.video_admin_comment_seen (admin_user_id, seen_at) VALUES
('29cbf2e1-6bd2-45e5-89b0-a7ced7061225', '2026-12-28T21:41:21.517+00:00'),
('482d8d00-e660-429a-a364-361d7f9e9dea', '2026-12-16T20:54:36.947+00:00'),
('550d7634-4315-4b65-9d25-f0c5ed0d6159', '2026-12-16T15:31:44+00:00'),
('622e7fca-563a-480a-b9b0-7c0090a1ab06', '2026-12-16T17:05:21.183+00:00'),
('ec6d117f-5f41-4feb-965b-b7794046c129', '2026-12-16T18:17:09.848+00:00')
ON CONFLICT DO NOTHING;
