-- video_submission_member_notes (2 rows)
INSERT INTO public.video_submission_member_notes (id, submission_id, admin_user_id, note, created_at, updated_at) VALUES
('28f077ab-9d8a-496b-98f3-9df2a74bfd99', 'f8e7f8e5-6eba-42e4-b649-762cf4a12d50', '29cbf2e1-6bd2-45e5-89b0-a7ced7061225', 'Hi Amy, just leting you know that I submitted your video to compliance today.', '2026-12-10T17:48:24.805207+00:00', '2026-12-10T17:48:24.746+00:00'),
('4ad9a761-322d-4424-a9da-bfbb50a8f1d1', 'f8e7f8e5-6eba-42e4-b649-762cf4a12d50', '550d7634-4315-4b65-9d25-f0c5ed0d6159', 'this is a test it''s me Carol', '2026-12-10T20:01:14.992279+00:00', '2026-12-10T20:01:14.966+00:00')
ON CONFLICT DO NOTHING;
