create table if not exists public.admin_chat_reads (
  message_id uuid not null references public.admin_chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

alter table public.admin_chat_reads enable row level security;

create policy "Admins manage own chat reads"
  on public.admin_chat_reads
  for all to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
  );

grant select, insert, update, delete on public.admin_chat_reads to authenticated;
grant all on public.admin_chat_reads to service_role;