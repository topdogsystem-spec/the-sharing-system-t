-- One code per plan.
--
-- Saving used to insert a brand-new row (and a brand-new code) on every click,
-- so a printed sheet could carry a code that restored an older snapshot. Now a
-- caller that already holds a code updates that same row in place: the code is
-- unchanged, the payload is refreshed, and the 90-day window restarts.
--
-- The code remains the only credential — exactly as with restore, whoever holds
-- the code can refresh that plan. An unknown or expired code falls through and
-- a fresh code is minted, so a stale code can never hijack another plan.

drop function if exists public.save_calculator_plan(jsonb);

create or replace function public.save_calculator_plan(
  _payload jsonb,
  _code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  normalized text;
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

  -- Re-saving a plan whose code the caller already holds updates that plan, so
  -- the code never changes.
  normalized := upper(regexp_replace(coalesce(_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if length(normalized) = 8 then
    update public.calculator_plans
       set payload = _payload,
           updated_at = now(),
           expires_at = now() + interval '90 days'
     where code = normalized
       and expires_at > now();
    if found then
      return jsonb_build_object('code', normalized, 'updated', true);
    end if;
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
      return jsonb_build_object('code', new_code, 'updated', false);
    exception when unique_violation then
      if attempt >= 5 then raise; end if;
    end;
  end loop;
end;
$$;

revoke execute on function public.save_calculator_plan(jsonb, text) from public;
grant execute on function public.save_calculator_plan(jsonb, text) to anon, authenticated;