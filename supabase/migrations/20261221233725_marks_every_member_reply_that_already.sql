-- The admin "a member replied" badge counts member follow-up replies that the
-- viewing admin has not opened yet. Read markers live in support_reply_reads,
-- keyed by (reply_id, user_id) — the same table members use to mark admin
-- replies read, so each admin's marker is independent.
--
-- The badge is brand new, so every member reply that already exists would
-- otherwise light it up on first load. Treat that history as already read:
-- only replies arriving from now on raise the badge. The per-ticket
-- "N member follow-ups" line in the Support portal still shows the history.
insert into public.support_reply_reads (reply_id, user_id)
select r.id, ur.user_id
from public.support_replies r
cross join public.user_roles ur
where r.author_role = 'user'
  and ur.role in ('admin', 'super_admin')
on conflict (reply_id, user_id) do nothing;