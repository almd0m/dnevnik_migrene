-- Daily check-ins: confirmed days with/without headache.
-- A day with no row is "unknown", not "headache-free".

create table daily_checkins (
  user_id      uuid not null references profiles(id) on delete cascade,
  day          date not null,  -- calendar day in Europe/Podgorica (profiles has no timezone column)
  had_headache boolean not null,
  created_at   timestamptz not null default now(),
  primary key (user_id, day)
);

alter table daily_checkins enable row level security;

create policy "own checkins select" on daily_checkins for select using (auth.uid() = user_id);
create policy "own checkins insert" on daily_checkins for insert with check (auth.uid() = user_id);
create policy "own checkins update" on daily_checkins for update using (auth.uid() = user_id);
create policy "own checkins delete" on daily_checkins for delete using (auth.uid() = user_id);

-- Every new headache entry marks its day as a headache day.
-- Insert-only: editing started_at or deleting an entry does not revert the check-in.
create function mark_headache_day()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into daily_checkins (user_id, day, had_headache)
  values (new.user_id, (new.started_at at time zone 'Europe/Podgorica')::date, true)
  on conflict (user_id, day) do update set had_headache = true;
  return new;
end;
$$;

create trigger headache_entries_mark_day
  after insert on headache_entries
  for each row execute function mark_headache_day();

-- Backfill days from entries that existed before this migration.
insert into daily_checkins (user_id, day, had_headache)
select distinct user_id, (started_at at time zone 'Europe/Podgorica')::date, true
from headache_entries
on conflict (user_id, day) do update set had_headache = true;
