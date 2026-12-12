-- Saved calculator plans for pet owners who are not members. A plan is a
-- snapshot of the calculator (saved pets + current-brand comparison) keyed by a
-- short, unguessable restore code. The code is the only credential, so the
-- table itself is never exposed: reads and writes go through the two
-- security-definer functions below, which are the only things granted to anon.

create table public.calculator_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days'
);

create index calculator_plans_expires_at_idx
  on public.calculator_plans (expires_at);

grant all on public.calculator_plans to service_role;

alter table public.calculator_plans enable row level security;
-- Intentionally no policies: only the security-definer functions below can
-- read or write this table. An anon caller must know the code to get a plan.

create or replace function public.save_calculator_plan(_payload jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  new_code text;
  i int;
  attempt int := 0;
begin
  if _payload is null or jsonb_typeof(_payload) <> 'object' then
    raise exception 'invalid plan payload';
  end if;
  if length(_payload::text) > 20000 then
    raise exception 'plan payload too large';
  end if;

  loop
    attempt := attempt + 1;
    new_code := '';
    for i in 1..8 loop
      new_code := new_code
        || substr(alphabet, (floor(random() * length(alphabet)) + 1)::int, 1);
    end loop;
    begin
      insert into public.calculator_plans (code, payload)
      values (new_code, _payload);
      return new_code;
    exception when unique_violation then
      if attempt >= 5 then raise; end if;
    end;
  end loop;
end;
$$;

create or replace function public.restore_calculator_plan(_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  result jsonb;
begin
  normalized := upper(regexp_replace(coalesce(_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if length(normalized) <> 8 then
    return null;
  end if;

  select payload into result
    from public.calculator_plans
   where code = normalized
     and expires_at > now();

  if result is null then
    return null;
  end if;

  -- Using a plan keeps it alive: refresh the 90-day window on every restore.
  update public.calculator_plans
     set expires_at = now() + interval '90 days',
         updated_at = now()
   where code = normalized;

  return result;
end;
$$;

revoke execute on function public.save_calculator_plan(jsonb) from public;
revoke execute on function public.restore_calculator_plan(text) from public;
grant execute on function public.save_calculator_plan(jsonb) to anon, authenticated;
grant execute on function public.restore_calculator_plan(text) to anon, authenticated;