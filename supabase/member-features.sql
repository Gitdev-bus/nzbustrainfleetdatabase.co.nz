-- NZBTFD member features
-- Run this in Supabase Dashboard > SQL Editor after the original profile setup.
-- All member records are private and protected by Row Level Security.

create table if not exists public.saved_vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fleet_number text not null,
  category text not null default '',
  vehicle_detail text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, fleet_number, category)
);
alter table public.saved_vehicles enable row level security;
grant select, insert, delete on public.saved_vehicles to authenticated;
drop policy if exists "Users manage their own saved vehicles" on public.saved_vehicles;
create policy "Users manage their own saved vehicles"
  on public.saved_vehicles for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create unique index if not exists collections_user_name_unique
  on public.collections (user_id, lower(name));
alter table public.collections enable row level security;
grant select, insert, update, delete on public.collections to authenticated;
drop policy if exists "Users manage their own collections" on public.collections;
create policy "Users manage their own collections"
  on public.collections for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.collection_vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  collection_id uuid not null references public.collections(id) on delete cascade,
  saved_vehicle_id uuid not null references public.saved_vehicles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (collection_id, saved_vehicle_id)
);
alter table public.collection_vehicles enable row level security;
grant select, insert, delete on public.collection_vehicles to authenticated;
drop policy if exists "Users manage their own collection vehicles" on public.collection_vehicles;
create policy "Users manage their own collection vehicles"
  on public.collection_vehicles for all to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (select 1 from public.collections c
      where c.id = collection_id and c.user_id = (select auth.uid()))
    and exists (select 1 from public.saved_vehicles v
      where v.id = saved_vehicle_id and v.user_id = (select auth.uid()))
  )
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.collections c
      where c.id = collection_id and c.user_id = (select auth.uid()))
    and exists (select 1 from public.saved_vehicles v
      where v.id = saved_vehicle_id and v.user_id = (select auth.uid()))
  );

create table if not exists public.fleet_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  notify_additions boolean not null default true,
  notify_removals boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.fleet_notification_preferences enable row level security;
grant select, insert, update on public.fleet_notification_preferences to authenticated;
drop policy if exists "Users manage their own notification preferences" on public.fleet_notification_preferences;
create policy "Users manage their own notification preferences"
  on public.fleet_notification_preferences for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.change_request_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fleet_number text not null,
  category text not null,
  change_type text not null,
  request_message text not null,
  source_url text,
  status text not null default 'Submitted',
  submitted_at timestamptz not null default now()
);
alter table public.change_request_history enable row level security;
grant select, insert on public.change_request_history to authenticated;
drop policy if exists "Users read their own change request history" on public.change_request_history;
create policy "Users read their own change request history"
  on public.change_request_history for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Users add their own change requests" on public.change_request_history;
create policy "Users add their own change requests"
  on public.change_request_history for insert to authenticated
  with check ((select auth.uid()) = user_id);
