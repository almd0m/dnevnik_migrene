-- Initial schema: profiles, weather_readings, headache_entries + 24h pressure delta view

-- =========== PROFILES ===========
create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text,
  latitude      double precision not null check (latitude between -90 and 90),
  longitude     double precision not null check (longitude between -180 and 180),
  location_name text,
  created_at    timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "own profile select" on profiles for select using (auth.uid() = id);
create policy "own profile insert" on profiles for insert with check (auth.uid() = id);
create policy "own profile update" on profiles for update using (auth.uid() = id);

-- =========== WEATHER_READINGS ===========
-- Coordinates rounded to 2 decimals (~1 km) so readings are shared between
-- users at the same location and the UNIQUE constraint behaves predictably.
create table weather_readings (
  id                   bigint generated always as identity primary key,
  latitude             numeric(5,2) not null,
  longitude            numeric(5,2) not null,
  time                 timestamptz not null,
  pressure_msl         real,
  surface_pressure     real,
  temperature_2m       real,
  relative_humidity_2m real,
  fetched_at           timestamptz not null default now(),
  unique (latitude, longitude, time)
);

create index weather_readings_loc_time_idx
  on weather_readings (latitude, longitude, time desc);

alter table weather_readings enable row level security;

-- Public read; no insert/update policy on purpose — writes go through the
-- fetch-weather Edge Function using the service role key (bypasses RLS).
create policy "weather public read" on weather_readings
  for select using (true);

-- =========== HEADACHE_ENTRIES ===========
create table headache_entries (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references profiles(id) on delete cascade,
  started_at       timestamptz not null,
  duration_minutes integer check (duration_minutes > 0),  -- NULL = still ongoing
  intensity        smallint not null check (intensity between 0 and 10),
  symptoms         text[] not null default '{}',
  triggers         text[] not null default '{}',
  medication       text,
  note             text,
  created_at       timestamptz not null default now()
);

create index headache_entries_user_time_idx
  on headache_entries (user_id, started_at desc);

alter table headache_entries enable row level security;

create policy "own entries select" on headache_entries for select using (auth.uid() = user_id);
create policy "own entries insert" on headache_entries for insert with check (auth.uid() = user_id);
create policy "own entries update" on headache_entries for update using (auth.uid() = user_id);
create policy "own entries delete" on headache_entries for delete using (auth.uid() = user_id);

-- =========== 24H PRESSURE DELTA ===========
-- Self-join on exact time - 24h (robust to gaps in the hourly series,
-- unlike lag(24) which counts rows).
create view weather_with_delta as
select w.*,
       w.pressure_msl - prev.pressure_msl as pressure_change_24h
from weather_readings w
left join weather_readings prev
  on prev.latitude  = w.latitude
 and prev.longitude = w.longitude
 and prev.time      = w.time - interval '24 hours';
