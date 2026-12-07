-- Demo data for the risk estimate. NOT a migration: run manually in the SQL Editor.
--
-- Prerequisites: a DEDICATED demo account (Authentication -> Users -> Add user)
-- with a profile row (e.g. Podgorica 42.44, 19.26) and weather already backfilled.
--
-- For the last 60 finished days in daily_weather at the profile location:
--   pressure 'drop' day -> headache with probability 0.75, any other day -> 0.10.
-- Headache days are inserted into headache_entries (the trigger fills daily_checkins),
-- other days into daily_checkins with had_headache = false.
--
-- Safe to re-run: deletes previous demo data first. It deletes ALL daily_checkins of
-- the account, so it refuses to run on an account that has real (non-demo) entries.

do $$
declare
  demo_email text := 'demo@gmai.com';  -- <== upiši email demo naloga

  demo_id  uuid;
  loc      record;
  d        record;
  today    date := (now() at time zone 'Europe/Podgorica')::date;
  sick     boolean;
  n_days   int := 0;
  n_sick   int := 0;
  n_drop   int := 0;
  n_drop_sick int := 0;
begin
  select id into demo_id from auth.users where email = demo_email;
  if demo_id is null then
    raise exception 'Nalog % ne postoji.', demo_email;
  end if;

  select latitude, longitude into loc from profile_locations where id = demo_id;
  if not found then
    raise exception 'Nalog % nema profil (lokaciju).', demo_email;
  end if;

  if exists (select 1 from headache_entries
             where user_id = demo_id and note is distinct from '[demo]') then
    raise exception 'Nalog % ima stvarne unose — skripta je samo za poseban demo nalog.', demo_email;
  end if;

  delete from headache_entries where user_id = demo_id and note = '[demo]';
  delete from daily_checkins   where user_id = demo_id;

  perform setseed(0.42);

  for d in
    select * from (
      select w.day, w.pressure_cat
      from daily_weather w
      where w.latitude = loc.latitude
        and w.longitude = loc.longitude
        and w.day < today
      order by w.day desc
      limit 60
    ) last60
    order by day
  loop
    sick := random() < case when d.pressure_cat = 'drop' then 0.75 else 0.10 end;

    if sick then
      insert into headache_entries (user_id, started_at, duration_minutes, intensity, note)
      values (
        demo_id,
        (d.day + time '14:00') at time zone 'Europe/Podgorica',
        60 + floor(random() * 181)::int,   -- 60..240 min
        4 + floor(random() * 5)::int,      -- 4..8
        '[demo]'
      );
    else
      insert into daily_checkins (user_id, day, had_headache)
      values (demo_id, d.day, false);
    end if;

    n_days := n_days + 1;
    n_sick := n_sick + sick::int;
    if d.pressure_cat = 'drop' then
      n_drop := n_drop + 1;
      n_drop_sick := n_drop_sick + sick::int;
    end if;
  end loop;

  raise notice 'Demo: % dana, % s glavoboljom; pad pritiska: % dana, % s glavoboljom.',
    n_days, n_sick, n_drop, n_drop_sick;
end
$$;
