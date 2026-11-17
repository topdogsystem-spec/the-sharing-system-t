-- Tracks release forms shared by reps (premium/admin) so they can see who
-- they sent the Video Release Form to and whether that person signed it.
create table if not exists public.release_form_shares (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_name text,
  signed boolean not null default false,
  signer_first_name text,
  signer_last_name text,
  signer_email text,
  signed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Reps own their own release-form shares.
grant select, insert, update, delete on public.release_form_shares to authenticated;
grant all on public.release_form_shares to service_role;

alter table public.release_form_shares enable row level security;

-- Owners can read, insert, update, and delete their own rows.
create policy "Owners manage own release form shares"
  on public.release_form_shares
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- A public visitor can look up a share by token (to mark it signed) without
-- authenticating. Only the token + signed columns are needed publicly; the
-- service_role handles the actual write, so anon only needs SELECT to resolve
-- the token.
create policy "Public resolves release form share by token"
  on public.release_form_shares
  for select to anon
  using (true);

grant select on public.release_form_shares to anon;