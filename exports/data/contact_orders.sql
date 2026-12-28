-- contact_orders (4 rows)
INSERT INTO public.contact_orders (id, contact_id, user_id, order_date, items, created_at) VALUES
('04dfd738-e2e2-4492-bc34-23797871d3e2', '8d18a415-d423-4678-b2f4-1dba027d744b', '29cbf2e1-6bd2-45e5-89b0-a7ced7061225', '2026-12-24', 'Lamb and rice dog food
Ugly bones large
Fish oil', '2026-12-24T18:38:51.964346+00:00'),
('1babb234-20ae-4dde-ad9f-2d2baad425a9', '8d18a415-d423-4678-b2f4-1dba027d744b', '29cbf2e1-6bd2-45e5-89b0-a7ced7061225', '2026-12-07', 'Bully Stick', '2026-12-24T19:48:54.583832+00:00'),
('5d0264e1-05ae-4643-8a8f-eeabe1c678b9', '8d18a415-d423-4678-b2f4-1dba027d744b', '29cbf2e1-6bd2-45e5-89b0-a7ced7061225', '2026-12-27', 'Chocolate Protein Shake', '2026-12-27T00:37:24.099494+00:00'),
('c6a91e51-34f5-4b7b-87ca-6677804f494a', '8d18a415-d423-4678-b2f4-1dba027d744b', '29cbf2e1-6bd2-45e5-89b0-a7ced7061225', '2026-12-24', 'Lamb and Rice Dog Food
Bully Sticks
Fish Oil', '2026-12-24T18:18:15.298559+00:00')
ON CONFLICT DO NOTHING;
