-- Keep daily_checkins in sync when a headache entry is edited or deleted
-- (the original trigger only handled INSERT).
--
-- INSERT / UPDATE: the entry's (new) day is marked as a headache day.
-- UPDATE / DELETE: if the entry's old day has no headache entries left, its check-in
-- row is removed, so the day goes back to "unknown" instead of staying a false
-- headache day that would skew get_risk().

create or replace function mark_headache_day()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  old_day date;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    old_day := (old.started_at at time zone 'Europe/Podgorica')::date;
    delete from daily_checkins c
    where c.user_id = old.user_id
      and c.day = old_day
      and not exists (
        select 1 from headache_entries e
        where e.user_id = old.user_id
          and (e.started_at at time zone 'Europe/Podgorica')::date = old_day
      );
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    insert into daily_checkins (user_id, day, had_headache)
    values (new.user_id, (new.started_at at time zone 'Europe/Podgorica')::date, true)
    on conflict (user_id, day) do update set had_headache = true;
  end if;

  return null;
end;
$$;

drop trigger headache_entries_mark_day on headache_entries;

create trigger headache_entries_mark_day
  after insert or update of started_at, user_id or delete on headache_entries
  for each row execute function mark_headache_day();
