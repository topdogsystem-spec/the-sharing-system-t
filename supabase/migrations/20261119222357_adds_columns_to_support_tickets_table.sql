alter table public.support_tickets add column if not exists first_name text;
alter table public.support_tickets add column if not exists last_name text;
alter table public.support_tickets add column if not exists phone text;
alter table public.support_tickets add column if not exists assigned_to uuid references auth.users(id) on delete set null;
alter table public.support_tickets add column if not exists updated_at timestamptz not null default now();