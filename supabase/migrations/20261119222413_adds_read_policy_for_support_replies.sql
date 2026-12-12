create policy "Read support replies"
  on public.support_replies
  for select to authenticated
  using (
    exists (
      select 1 from public.support_tickets t
      where t.id = support_replies.ticket_id
      and t.user_id = auth.uid()
    )
  );