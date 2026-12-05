-- Correct the pgcrypto schema reference for hosted Supabase projects.

create or replace function public.galaxy_create_room(member_limit smallint)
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
  loop
    new_code := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 6));
    begin
      insert into public.galaxy_rooms (code, participant_limit)
      values (new_code, member_limit)
      returning * into created_room;
      exit;
    exception when unique_violation then
      -- Regenerate a room code and retry.
    end;
  end loop;
  insert into public.galaxy_room_members (room_id, user_id, display_name, slot_index)
  values (created_room.id, auth.uid(), 'Host', 1);
  return created_room;
end;
$$;

create or replace function public.galaxy_create_export_order(payload jsonb)
returns public.galaxy_export_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  created_order public.galaxy_export_orders;
  new_reference text;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  loop
    new_reference := upper(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 8));
    begin
      insert into public.galaxy_export_orders (reference_code, strip_payload)
      values (new_reference, payload)
      returning * into created_order;
      exit;
    exception when unique_violation then
      -- Regenerate a payment reference and retry.
    end;
  end loop;
  return created_order;
end;
$$;
