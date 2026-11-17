-- Store the captured signature image (data URL) and an archived flag on each
-- release-form share so signed forms can be archived and viewed later.
alter table public.release_form_shares
  add column if not exists signature_data_url text,
  add column if not exists archived boolean not null default false;

-- service_role already has all privileges on this table; no new grants needed.