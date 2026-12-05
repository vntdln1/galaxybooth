-- Only email/password accounts may redeem promotional codes.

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
    raise exception 'login akun diperlukan';
  end if;
  if (select email from auth.users where id = auth.uid()) is null then
    raise exception 'masuk atau bikin akun email dulu buat pakai redeem';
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

  update public.galaxy_redeem_codes set redemption_count = redemption_count + 1 where id = matched_code.id;
  return redeemed;
end;
$$;
