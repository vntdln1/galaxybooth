-- Production hardening: account verification, room-code entropy, payload limits, and order polling.

alter table public.galaxy_rooms
  drop constraint if exists galaxy_rooms_code_check;
alter table public.galaxy_rooms
  add constraint galaxy_rooms_code_check check (code ~ '^[A-Z0-9]{6,12}$');

alter table public.galaxy_room_photos
  drop constraint if exists galaxy_room_photos_photo_data_check;
alter table public.galaxy_room_photos
  add constraint galaxy_room_photos_photo_data_check check (char_length(photo_data) <= 1000000);

grant select on table public.galaxy_export_orders to authenticated;

create or replace function public.galaxy_create_room(member_limit smallint, chosen_strip_size smallint default 4)
returns public.galaxy_rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  created_room public.galaxy_rooms;
  new_code text;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if member_limit not between 2 and 4 then
    raise exception 'member limit must be between 2 and 4';
  end if;
  if chosen_strip_size not between 3 and 4 then
    raise exception 'strip size must be 3 or 4';
  end if;
  loop
    new_code := upper(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 12));
    begin
      insert into public.galaxy_rooms (code, participant_limit, strip_size)
      values (new_code, member_limit, chosen_strip_size)
      returning * into created_room;
      exit;
    exception when unique_violation then
      -- Regenerate and retry.
    end;
  end loop;
  insert into public.galaxy_room_members (room_id, user_id, display_name, slot_index)
  values (created_room.id, auth.uid(), 'Host', 1);
  return created_room;
end;
$$;

create or replace function public.galaxy_save_turn_photo(target_room_id uuid, target_photo_data text)
returns public.galaxy_room_photos
language plpgsql
security definer
set search_path = public
as $$
declare
  target_room public.galaxy_rooms;
  current_members integer;
  last_photo public.galaxy_room_photos;
  expected_member uuid;
  next_strip_slot smallint;
  own_photo_index smallint;
  saved_photo public.galaxy_room_photos;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if char_length(target_photo_data) > 1000000 then
    raise exception 'foto terlalu besar, coba ambil ulang';
  end if;
  if target_photo_data !~ '^data:image/(jpeg|jpg|png|webp);base64,' then
    raise exception 'format foto tidak didukung';
  end if;

  select * into target_room from public.galaxy_rooms where id = target_room_id and status = 'waiting' and expires_at > now() for update;
  if not found then
    raise exception 'room sudah selesai atau tidak tersedia';
  end if;
  if not public.is_galaxy_room_member(target_room_id) then
    raise exception 'room access denied';
  end if;

  select count(*) into current_members from public.galaxy_room_members where room_id = target_room_id;
  if current_members < target_room.participant_limit then
    raise exception 'tunggu semua teman masuk dulu';
  end if;

  select * into last_photo from public.galaxy_room_photos where room_id = target_room_id order by strip_slot desc limit 1;
  if found then
    next_strip_slot := last_photo.strip_slot + 1;
    if next_strip_slot > target_room.strip_size then
      raise exception 'strip ini sudah penuh';
    end if;
    select user_id into expected_member from public.galaxy_room_members
      where room_id = target_room_id and slot_index > (select slot_index from public.galaxy_room_members where room_id = target_room_id and user_id = last_photo.user_id)
      order by slot_index asc limit 1;
    if expected_member is null then
      select user_id into expected_member from public.galaxy_room_members where room_id = target_room_id order by slot_index asc limit 1;
    end if;
  else
    next_strip_slot := 1;
    select user_id into expected_member from public.galaxy_room_members where room_id = target_room_id order by slot_index asc limit 1;
  end if;

  if expected_member <> auth.uid() then
    raise exception 'belum giliran kamu, tunggu temanmu jepret dulu';
  end if;

  select coalesce(max(photo_index), 0) + 1 into own_photo_index
  from public.galaxy_room_photos where room_id = target_room_id and user_id = auth.uid();

  insert into public.galaxy_room_photos (room_id, user_id, photo_index, strip_slot, photo_data)
  values (target_room_id, auth.uid(), own_photo_index, next_strip_slot, target_photo_data)
  returning * into saved_photo;

  if next_strip_slot = target_room.strip_size then
    update public.galaxy_rooms set status = 'complete' where id = target_room_id;
  end if;
  return saved_photo;
end;
$$;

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
  if (select email_confirmed_at from auth.users where id = auth.uid()) is null then
    raise exception 'verifikasi email dulu sebelum pakai kode redeem';
  end if;

  select * into matched_code from public.galaxy_redeem_codes where code = upper(trim(redeem_input)) for update;
  if not found then raise exception 'kode tidak ditemukan'; end if;
  if not matched_code.is_active or matched_code.starts_at > now() or (matched_code.expires_at is not null and matched_code.expires_at <= now()) then raise exception 'kode sudah tidak aktif'; end if;
  if matched_code.redemption_count >= matched_code.max_redemptions then raise exception 'kuota kode sudah habis'; end if;
  if exists (select 1 from public.galaxy_redeem_redemptions where code_id = matched_code.id and user_id = auth.uid()) then raise exception 'kode ini sudah pernah kamu pakai'; end if;

  insert into public.galaxy_redeem_redemptions (code_id, benefit, remaining_free_exports, pass_expires_at)
  values (matched_code.id, matched_code.benefit, case when matched_code.benefit = 'credits' then matched_code.free_exports else 0 end, case when matched_code.benefit = 'day_pass' then now() + make_interval(hours => matched_code.duration_hours) else null end)
  returning * into redeemed;
  update public.galaxy_redeem_codes set redemption_count = redemption_count + 1 where id = matched_code.id;
  return redeemed;
end;
$$;

create or replace function public.galaxy_purge_expired_rooms()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  purged_count integer;
begin
  delete from public.galaxy_rooms where expires_at <= now();
  get diagnostics purged_count = row_count;
  return purged_count;
end;
$$;

grant execute on function public.galaxy_purge_expired_rooms() to authenticated;
