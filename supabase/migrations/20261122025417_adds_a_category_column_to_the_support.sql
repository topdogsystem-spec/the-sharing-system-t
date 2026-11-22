alter table public.support_tickets
  add column if not exists category text not null default 'General';

-- Backfill any pre-column rows (NULL is impossible with NOT NULL default, but
-- guard against the case where the column was added without a default).
update public.support_tickets set category = 'General' where category is null;