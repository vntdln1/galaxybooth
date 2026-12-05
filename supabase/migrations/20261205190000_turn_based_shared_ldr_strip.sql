-- One shared, turn-based photo strip for every LDR room.

alter table public.galaxy_rooms
add column strip_size smallint not null default 4 check (strip_size between 3 and 4);

alter table public.galaxy_room_photos
add column strip_slot smallint;

with numbered as (
  select ctid, row_number() over (partition by room_id order by updated_at, user_id, photo_index) as assigned_slot
  from public.galaxy_room_photos
)
update public.galaxy_room_photos as photo
set strip_slot = numbered.assigned_slot
from numbered
where photo.ctid = numbered.ctid;

alter table public.galaxy_room_photos
alter column strip_slot set not null;

alter table public.galaxy_room_photos
add constraint galaxy_room_photos_room_strip_slot_key unique (room_id, strip_slot);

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
    new_code := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 6));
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
  if char_length(target_photo_data) > 2500000 then
    raise exception 'photo is too large';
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

grant execute on function public.galaxy_create_room(smallint, smallint) to authenticated;
grant execute on function public.galaxy_save_turn_photo(uuid, text) to authenticated;
