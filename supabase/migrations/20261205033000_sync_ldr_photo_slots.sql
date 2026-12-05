-- Sync individual LDR photo slots between members in real time.

create table public.galaxy_room_photos (
  room_id uuid not null references public.galaxy_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  photo_index smallint not null check (photo_index between 1 and 4),
  photo_data text not null check (char_length(photo_data) <= 2500000),
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id, photo_index)
);

alter table public.galaxy_room_photos enable row level security;

create policy "room members can view synced photos"
on public.galaxy_room_photos for select
using (public.is_galaxy_room_member(room_id));

create or replace function public.galaxy_save_room_photo(
  target_room_id uuid,
  target_photo_index smallint,
  target_photo_data text
)
returns public.galaxy_room_photos
language plpgsql
security definer
set search_path = public
as $$
declare
  saved_photo public.galaxy_room_photos;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  if not public.is_galaxy_room_member(target_room_id) then
    raise exception 'room access denied';
  end if;
  if target_photo_index not between 1 and 4 then
    raise exception 'photo index must be between 1 and 4';
  end if;
  if char_length(target_photo_data) > 2500000 then
    raise exception 'photo is too large';
  end if;
  insert into public.galaxy_room_photos (room_id, user_id, photo_index, photo_data)
  values (target_room_id, auth.uid(), target_photo_index, target_photo_data)
  on conflict (room_id, user_id, photo_index)
  do update set photo_data = excluded.photo_data, updated_at = now()
  returning * into saved_photo;
  return saved_photo;
end;
$$;

grant execute on function public.galaxy_save_room_photo(uuid, smallint, text) to authenticated;
alter publication supabase_realtime add table public.galaxy_room_photos;
