-- video_submission_admin_notes (4 rows)
INSERT INTO public.video_submission_admin_notes (id, submission_id, admin_user_id, note, created_at, updated_at) VALUES
('2358db2b-27c4-43b0-9908-f109bdd94fd3', '348bbcec-6262-4a5f-b0a9-210f046050ae', '29cbf2e1-6bd2-45e5-89b0-a7ced7061225', 'I think it''s a good video. Just in time for the Holidays but I think it will be good year round.', '2026-12-15T22:36:04.472566+00:00', '2026-12-15T22:36:04.449+00:00'),
('bf625dde-308b-4b9a-a0ab-b13553944ed7', '348bbcec-6262-4a5f-b0a9-210f046050ae', '550d7634-4315-4b65-9d25-f0c5ed0d6159', 'Love it!!! 
can you ask Meagan to fast rack for us!!', '2026-12-16T15:05:08.164727+00:00', '2026-12-16T15:05:08.116+00:00'),
('cc054c57-aeb8-41f1-b427-8bad7cfb3023', '02e4bce2-8e86-4848-88f2-06abca405425', '29cbf2e1-6bd2-45e5-89b0-a7ced7061225', 'This video is submitted to Compliance for review.', '2026-12-10T17:38:55.273011+00:00', '2026-12-10T17:38:55.273011+00:00'),
('ed6b6432-4c58-4bb5-b8ad-6f19eac2125e', 'f8e7f8e5-6eba-42e4-b649-762cf4a12d50', '29cbf2e1-6bd2-45e5-89b0-a7ced7061225', 'Hey admins, this is a great illustration of a field rep who will likely use this video personally and have it trackable. Also, I think she did a great job. My vote is to include it in the library. I can submit it to compliance right away.', '2026-12-10T17:38:55.273011+00:00', '2026-12-10T17:38:55.273011+00:00')
ON CONFLICT DO NOTHING;
