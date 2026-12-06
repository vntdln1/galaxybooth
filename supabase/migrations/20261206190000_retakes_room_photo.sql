-- RLS already limits room visibility to members, but PostgREST also needs
-- table-level SELECT. Without this grant, a refreshed room cannot be restored.
grant select on table public.galaxy_rooms to authenticated;

-- A participant may retake only the most recent shared frame. Lock the room to
-- serialize retakes with the turn-taking insert RPC.
create or replace function public.galaxy_delete_last_photo(target_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  target_room public.galaxy_rooms;
  last_photo public.galaxy_room_photos;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  select * into target_room from public.galaxy_rooms
  where id = target_room_id and expires_at > now() for update;
  if not found then raise exception 'room sudah tidak aktif'; end if;
  if not exists (select 1 from public.galaxy_room_members
                 where room_id = target_room_id and user_id = auth.uid()) then
    raise exception 'kamu bukan anggota room ini';
  end if;
  select * into last_photo from public.galaxy_room_photos
  where room_id = target_room_id order by strip_slot desc limit 1 for update;
  if not found then return false; end if;
  if last_photo.user_id <> auth.uid() then
    raise exception 'foto terakhir diambil temanmu; hanya pemilik foto terakhir yang bisa mengulang';
  end if;
  delete from public.galaxy_room_photos where room_id = last_photo.room_id
    and user_id = last_photo.user_id and photo_index = last_photo.photo_index;
  if target_room.status = 'complete' then
    update public.galaxy_rooms set status = 'waiting' where id = target_room_id;
  end if;
  return true;
end;
$$;
revoke all on function public.galaxy_delete_last_photo(uuid) from public;
grant execute on function public.galaxy_delete_last_photo(uuid) to authenticated;
