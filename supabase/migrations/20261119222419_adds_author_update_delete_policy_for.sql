create policy "Authors manage own support reply"
  on public.support_replies
  for update to authenticated
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);