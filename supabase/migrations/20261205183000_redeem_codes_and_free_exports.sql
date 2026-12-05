-- Email-account redemption and free-export entitlement system.

create type public.galaxy_redeem_benefit as enum ('credits', 'day_pass');

create table public.galaxy_redeem_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{4,32}$'),
  benefit public.galaxy_redeem_benefit not null,
  free_exports integer not null default 0 check (free_exports between 0 and 1000),
  duration_hours integer check (duration_hours between 1 and 720),
  max_redemptions integer not null default 1 check (max_redemptions between 1 and 1000000),
  redemption_count integer not null default 0 check (redemption_count >= 0),
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (benefit = 'credits' and free_exports > 0 and duration_hours is null)
    or (benefit = 'day_pass' and duration_hours is not null)
  )
);

create table public.galaxy_redeem_redemptions (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references public.galaxy_redeem_codes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  benefit public.galaxy_redeem_benefit not null,
  remaining_free_exports integer not null default 0 check (remaining_free_exports >= 0),
  pass_expires_at timestamptz,
  redeemed_at timestamptz not null default now(),
  last_used_at timestamptz,
  unique (code_id, user_id)
);

alter table public.galaxy_redeem_codes enable row level security;
alter table public.galaxy_redeem_redemptions enable row level security;

create policy "users can see their own redemptions"
on public.galaxy_redeem_redemptions for select
using (user_id = auth.uid());

grant select on table public.galaxy_redeem_redemptions to authenticated;

create or replace function public.galaxy_redeem_code(redeem_input text)
returns public.galaxy_redeem_redemptions
language plpgsql
security definer
set search_path = public
as $$
declare
  matched_code public.galaxy_redeem_codes;
  redeemed public.galaxy_redeem_redemptions;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;

  select * into matched_code
  from public.galaxy_redeem_codes
  where code = upper(trim(redeem_input))
  for update;

  if not found then
    raise exception 'kode tidak ditemukan';
  end if;
  if not matched_code.is_active or matched_code.starts_at > now() or (matched_code.expires_at is not null and matched_code.expires_at <= now()) then
    raise exception 'kode sudah tidak aktif';
  end if;
  if matched_code.redemption_count >= matched_code.max_redemptions then
    raise exception 'kuota kode sudah habis';
  end if;
  if exists (select 1 from public.galaxy_redeem_redemptions where code_id = matched_code.id and user_id = auth.uid()) then
    raise exception 'kode ini sudah pernah kamu pakai';
  end if;

  insert into public.galaxy_redeem_redemptions (code_id, benefit, remaining_free_exports, pass_expires_at)
  values (
    matched_code.id,
    matched_code.benefit,
    case when matched_code.benefit = 'credits' then matched_code.free_exports else 0 end,
    case when matched_code.benefit = 'day_pass' then now() + make_interval(hours => matched_code.duration_hours) else null end
  )
  returning * into redeemed;

  update public.galaxy_redeem_codes
  set redemption_count = redemption_count + 1
  where id = matched_code.id;

  return redeemed;
end;
$$;

create or replace function public.galaxy_claim_free_export()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  active_pass public.galaxy_redeem_redemptions;
  active_credit public.galaxy_redeem_redemptions;
begin
  if auth.uid() is null then
    return jsonb_build_object('granted', false, 'reason', 'login_required');
  end if;

  select * into active_pass
  from public.galaxy_redeem_redemptions
  where user_id = auth.uid()
    and benefit = 'day_pass'
    and pass_expires_at > now()
  order by pass_expires_at desc
  limit 1
  for update;
  if found then
    update public.galaxy_redeem_redemptions set last_used_at = now() where id = active_pass.id;
    return jsonb_build_object('granted', true, 'benefit', 'day_pass', 'expires_at', active_pass.pass_expires_at);
  end if;

  select * into active_credit
  from public.galaxy_redeem_redemptions
  where user_id = auth.uid()
    and benefit = 'credits'
    and remaining_free_exports > 0
  order by redeemed_at asc
  limit 1
  for update;
  if found then
    update public.galaxy_redeem_redemptions
    set remaining_free_exports = remaining_free_exports - 1, last_used_at = now()
    where id = active_credit.id;
    return jsonb_build_object('granted', true, 'benefit', 'credits', 'remaining', active_credit.remaining_free_exports - 1);
  end if;

  return jsonb_build_object('granted', false, 'reason', 'no_entitlement');
end;
$$;

grant execute on function public.galaxy_redeem_code(text) to authenticated;
grant execute on function public.galaxy_claim_free_export() to authenticated;
