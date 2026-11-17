alter table public.release_form_shares
  add column if not exists deleted_by_user boolean not null default false;