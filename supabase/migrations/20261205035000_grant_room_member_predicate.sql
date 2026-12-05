-- RLS policy evaluation needs execute access to the membership predicate.
grant execute on function public.is_galaxy_room_member(uuid) to authenticated;
