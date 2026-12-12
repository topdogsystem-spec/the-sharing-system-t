create table if not exists public.support_reply_reads (
  reply_id uuid not null references public.support_replies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (reply_id, user_id)
);