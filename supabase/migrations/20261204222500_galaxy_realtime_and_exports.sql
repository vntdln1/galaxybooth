-- Galaxy Photobooth: rooms for LDR mode and protected paid exports.
-- The application must use Supabase anonymous authentication before accessing these tables.

create extension if not exists pgcrypto;

create type public.galaxy_room_status as enum ('waiting', 'countdown', 'capturing', 'complete', 'expired');
create type public.galaxy_payment_status as enum ('pending', 'paid', 'expired', 'refunded');

create table public.galaxy_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  participant_limit smallint not null check (participant_limit between 2 and 4),
  status public.galaxy_room_status not null default 'waiting',
  countdown_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours'
);

create table public.galaxy_room_members (
  room_id uuid not null references public.galaxy_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  display_name text not null default 'Penjelajah',
  slot_index smallint check (slot_index between 1 and 4),
  photo_path text,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, slot_index)
);

create table public.galaxy_export_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  amount_idr integer not null default 5000 check (amount_idr = 5000),
  status public.galaxy_payment_status not null default 'pending',
  reference_code text not null unique check (reference_code ~ '^[A-Z0-9]{8}$'),
  strip_payload jsonb not null,
  paid_at timestamptz,
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now()
);

create table public.galaxy_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'trakteer',
  provider_event_id text unique,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text
);

alter table public.galaxy_rooms enable row level security;
alter table public.galaxy_room_members enable row level security;
alter table public.galaxy_export_orders enable row level security;
alter table public.galaxy_payment_events enable row level security;

create or replace function public.is_galaxy_room_member(target_room_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.galaxy_room_members
    where room_id = target_room_id and user_id = auth.uid()
  );
$$;

create policy "room owner can manage rooms"
on public.galaxy_rooms for all
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy "members can see their room"
on public.galaxy_rooms for select
using (public.is_galaxy_room_member(id));

create policy "members can see room members"
on public.galaxy_room_members for select
using (public.is_galaxy_room_member(room_id));

create policy "users can update their own membership"
on public.galaxy_room_members for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "owners can see exports"
on public.galaxy_export_orders for select
using (owner_id = auth.uid());

create policy "owners can create pending exports"
on public.galaxy_export_orders for insert
with check (owner_id = auth.uid() and status = 'pending');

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

create or replace function public.galaxy_join_room(invite_code text, member_name text default 'Penjelajah')
returns public.galaxy_rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  target_room public.galaxy_rooms;
  next_slot smallint;
  current_members integer;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  select * into target_room
  from public.galaxy_rooms
  where code = upper(invite_code) and status = 'waiting' and expires_at > now()
  for update;
  if not found then
    raise exception 'room unavailable';
  end if;
  if exists (select 1 from public.galaxy_room_members where room_id = target_room.id and user_id = auth.uid()) then
    return target_room;
  end if;
  select count(*) into current_members from public.galaxy_room_members where room_id = target_room.id;
  if current_members >= target_room.participant_limit then
    raise exception 'room is full';
  end if;
  select coalesce(min(slot), current_members + 1) into next_slot
  from generate_series(1, target_room.participant_limit) as slot
  where not exists (select 1 from public.galaxy_room_members where room_id = target_room.id and slot_index = slot);
  insert into public.galaxy_room_members (room_id, user_id, display_name, slot_index)
  values (target_room.id, auth.uid(), left(coalesce(nullif(trim(member_name), ''), 'Penjelajah'), 32), next_slot);
  return target_room;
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

revoke all on function public.is_galaxy_room_member(uuid) from public;
grant execute on function public.galaxy_create_room(smallint) to authenticated;
grant execute on function public.galaxy_join_room(text, text) to authenticated;
grant execute on function public.galaxy_create_export_order(jsonb) to authenticated;

alter publication supabase_realtime add table public.galaxy_rooms, public.galaxy_room_members;
