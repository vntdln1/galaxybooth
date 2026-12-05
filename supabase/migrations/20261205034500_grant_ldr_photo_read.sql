-- Authenticated room members need table-level read privilege in addition to RLS policy.
grant select on table public.galaxy_room_photos to authenticated;
