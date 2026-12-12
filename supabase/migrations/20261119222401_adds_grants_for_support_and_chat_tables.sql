grant select, insert, update, delete on public.support_tickets to authenticated;
grant all on public.support_tickets to service_role;
grant select, insert, update, delete on public.support_replies to authenticated;
grant all on public.support_replies to service_role;
grant select, insert, update, delete on public.support_reply_reads to authenticated;
grant all on public.support_reply_reads to service_role;
grant select, insert, update, delete on public.admin_chat_messages to authenticated;
grant all on public.admin_chat_messages to service_role;