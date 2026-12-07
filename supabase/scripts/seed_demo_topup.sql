-- Top up demo data up to yesterday. NOT a migration: run manually in the SQL Editor
-- (or: npx supabase db query --remote --yes -f supabase/scripts/seed_demo_topup.sql).
--
-- Unlike seed_demo.sql this script NEVER deletes anything: it only fills finished days
-- of the last 60 that have no check-in yet, using the same rule
-- (pressure 'drop' day -> headache with probability 0.75, other days -> 0.10).
-- Today is left empty on purpose, so the daily check-in can be shown live.
-- Run it shortly before the defense so the chart reaches the current date.

do $$
declare
  demo_email text := 'demo@gmai.com';  -- <== email demo naloga (isti kao u seed_demo.sql)

  demo_id uuid;
  loc     record;
  d       record;
  today   date := (now() at time zone 'Europe/Podgorica')::date;
  sick    boolean;
  n_days  int := 0;
  n_sick  int := 0;
begin
  select id into demo_id from auth.users where email = demo_email;
  if demo_id is null then
    raise exception 'Nalog % ne postoji.', demo_email;
  end if;

  select latitude, longitude into loc from profile_locations where id = demo_id;
  if not found then
    raise exception 'Nalog % nema profil (lokaciju).', demo_email;
  end if;

  for d in
    select w.day, w.pressure_cat
    from daily_weather w
    where w.latitude = loc.latitude
      and w.longitude = loc.longitude
      and w.day >= today - 60
      and w.day < today
      and not exists (select 1 from daily_checkins c where c.user_id = demo_id and c.day = w.day)
    order by w.day
  loop
    sick := random() < case when d.pressure_cat = 'drop' then 0.75 else 0.10 end;

    if sick then
      -- the trigger marks the day in daily_checkins
      insert into headache_entries (user_id, started_at, duration_minutes, intensity, note)
      values (
        demo_id,
        (d.day + time '14:00') at time zone 'Europe/Podgorica',
        60 + floor(random() * 181)::int,
        4 + floor(random() * 5)::int,
        '[demo]'
      );
    else
      insert into daily_checkins (user_id, day, had_headache) values (demo_id, d.day, false);
    end if;

    n_days := n_days + 1;
    n_sick := n_sick + sick::int;
  end loop;

  raise notice 'Dopunjeno: % dana, od toga % s glavoboljom.', n_days, n_sick;
end
$$;
