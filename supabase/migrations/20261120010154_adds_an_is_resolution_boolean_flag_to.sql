alter table public.support_replies
  add column if not exists is_resolution boolean not null default false;

-- Backfill: any existing reply whose body is exactly "Marked as resolved."
-- is already treated as a resolution by the UI, so flag it for consistency.
update public.support_replies
  set is_resolution = true
  where body = 'Marked as resolved.';

-- Grant access (service_role already has ALL from the original migration).
grant select, insert, update, delete on public.support_replies to authenticated;
grant all on public.support_replies to service_role;