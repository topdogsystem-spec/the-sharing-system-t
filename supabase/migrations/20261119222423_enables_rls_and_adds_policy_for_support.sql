alter table public.support_reply_reads enable row level security;

create policy "Owners manage own reply reads"
  on public.support_reply_reads
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);