-- Personalized migraine risk: daily_weather view + get_risk() RPC.

-- =========== CONSTANTS (single place; change with create or replace) ===========
create function risk_params()
returns table (
  min_hours                int,      -- a day counts only with at least this many hourly readings
  pressure_drop            numeric,  -- hPa, daily avg vs previous day
  pressure_rise            numeric,
  humidity_high            numeric,  -- %
  temp_swing               numeric,  -- °C, abs(daily avg delta)
  min_category_days        int,      -- a category is used only with n >= this
  prior_weight             numeric,  -- smoothing: (k + w*p0) / (n + w)
  medium_from              numeric,  -- probability thresholds for level
  high_from                numeric,
  cold_start_days          int,      -- known days needed for a personal estimate
  cold_start_pressure_drop numeric,  -- general rule while in cold start
  history_days             int
)
language sql
immutable
as $$
  select 20, -3.0, 3.0, 80.0, 5.0, 5, 3.0, 0.25, 0.50, 14, -5.0, 180
$$;

-- =========== DAILY WEATHER ===========
-- Calendar day in Europe/Podgorica (same as the daily_checkins trigger).
-- Deltas compare with day - 1 at the same location; a missing/incomplete previous
-- day gives NULL delta and NULL category for that factor.
create view daily_weather with (security_invoker = true) as
with hourly as (
  select latitude,
         longitude,
         (time at time zone 'Europe/Podgorica')::date as day,
         avg(pressure_msl)::numeric         as pressure_avg,
         avg(temperature_2m)::numeric       as temp_avg,
         avg(relative_humidity_2m)::numeric as humidity_avg,
         count(*)::int                      as hours
  from weather_readings
  group by 1, 2, 3
),
complete as (
  select h.*
  from hourly h
  cross join risk_params() p
  where h.hours >= p.min_hours
)
select c.latitude,
       c.longitude,
       c.day,
       c.pressure_avg,
       c.temp_avg,
       c.humidity_avg,
       c.hours,
       c.pressure_avg - prev.pressure_avg as pressure_delta,
       c.temp_avg - prev.temp_avg         as temp_delta,
       case
         when prev.day is null                              then null
         when c.pressure_avg - prev.pressure_avg <= p.pressure_drop then 'drop'
         when c.pressure_avg - prev.pressure_avg >= p.pressure_rise then 'rise'
         else 'stable'
       end as pressure_cat,
       case when c.humidity_avg >= p.humidity_high then 'high' else 'normal' end as humidity_cat,
       case
         when prev.day is null                               then null
         when abs(c.temp_avg - prev.temp_avg) >= p.temp_swing then 'swing'
         else 'calm'
       end as temp_cat
from complete c
cross join risk_params() p
left join complete prev
  on prev.latitude  = c.latitude
 and prev.longitude = c.longitude
 and prev.day       = c.day - 1;

-- "+4,1" / "−6,2" (Montenegrin decimal comma, real minus sign)
create function risk_format_signed(v numeric)
returns text
language sql
immutable
as $$
  select case when round(v, 1) < 0 then '−' when round(v, 1) > 0 then '+' else '±' end
         || replace(to_char(abs(round(v, 1)), 'FM9990.0'), '.', ',')
$$;

-- =========== GET_RISK ===========
-- Only auth.uid() is used: no parameters, so a caller cannot ask for another user.
-- RLS on profiles/daily_checkins applies as well (security invoker).
create function get_risk()
returns table (
  day          date,
  level        text,
  probability  numeric,
  factor       text,
  category     text,
  explanation  text,
  personalized boolean,
  known_days   int
)
language sql
stable
security invoker
set search_path = public
as $$
with p as (
  select * from risk_params()
),
today as (
  select (now() at time zone 'Europe/Podgorica')::date as d
),
loc as (
  select latitude, longitude from profile_locations where id = auth.uid()
),
weather as (
  select w.* from daily_weather w join loc using (latitude, longitude)
),
-- confirmed days with weather; today is excluded so it never predicts itself
known as (
  select c.had_headache, w.pressure_cat, w.humidity_cat, w.temp_cat
  from daily_checkins c
  join weather w on w.day = c.day
  cross join today t
  cross join p
  where c.user_id = auth.uid()
    and c.day >= t.d - p.history_days
    and c.day <  t.d
),
totals as (
  select count(*)::int                             as n_all,
         count(*) filter (where had_headache)::int as k_all
  from known
),
stats as (
  select f.factor, f.category,
         count(*)::int                               as n,
         count(*) filter (where k.had_headache)::int as k
  from known k
  cross join lateral (values ('pressure', k.pressure_cat),
                             ('humidity', k.humidity_cat),
                             ('temp',     k.temp_cat)) as f(factor, category)
  where f.category is not null
  group by f.factor, f.category
),
targets as (
  select t.d + o as day from today t, generate_series(0, 1) as o
),
scored as (
  select tg.day,
         w.day is not null                   as has_weather,
         exists (select 1 from loc)          as has_location,
         w.pressure_delta, w.temp_delta, w.humidity_avg, w.pressure_cat,
         tot.n_all, tot.k_all,
         tot.k_all::numeric / nullif(tot.n_all, 0) as p0,
         best.factor, best.category, best.n, best.k, best.smoothed,
         p.*
  from targets tg
  cross join p
  cross join totals tot
  left join weather w on w.day = tg.day
  left join lateral (
    select s.factor, s.category, s.n, s.k,
           (s.k + p.prior_weight * (tot.k_all::numeric / nullif(tot.n_all, 0)))
             / (s.n + p.prior_weight) as smoothed
    from stats s
    where s.n >= p.min_category_days
      and (s.factor, s.category) in (('pressure', w.pressure_cat),
                                     ('humidity', w.humidity_cat),
                                     ('temp',     w.temp_cat))
    order by smoothed desc, s.n desc
    limit 1
  ) best on true
),
decided as (
  select s.*,
         case
           when not s.has_location            then 'no_location'
           when not s.has_weather             then 'no_weather'
           when s.n_all < s.cold_start_days   then 'cold'
           when s.category is null            then 'fallback'
           else 'category'
         end as mode,
         coalesce(s.smoothed, s.p0) as prob
  from scored s
)
select
  d.day,
  case d.mode
    when 'no_location' then null
    when 'no_weather'  then null
    when 'cold' then
      case when d.pressure_delta <= d.cold_start_pressure_drop then 'medium' else 'low' end
    else
      case when d.prob < d.medium_from then 'low'
           when d.prob < d.high_from   then 'medium'
           else 'high' end
  end as level,
  case when d.mode in ('category', 'fallback') then round(d.prob, 3) end as probability,
  case d.mode
    when 'category' then d.factor
    when 'cold'     then case when d.pressure_delta is not null then 'pressure' end
  end as factor,
  case d.mode
    when 'category' then d.category
    when 'cold'     then d.pressure_cat
  end as category,
  case d.mode
    when 'no_location' then 'Lokacija nije podešena.'
    when 'no_weather'  then 'Nema dovoljno vremenskih podataka za ovaj dan.'
    when 'cold' then
      case when d.pressure_delta <= d.cold_start_pressure_drop
           then format('Najavljen veliki pad pritiska (%s hPa), čest okidač migrene.',
                       risk_format_signed(d.pressure_delta))
           else 'Bez većeg pada pritiska.'
      end
      || format(' Za ličnu procjenu potrebno je još %s potvrđenih dana.',
                d.cold_start_days - d.n_all)
    when 'fallback' then
      format('Nema dovoljno sličnih dana za procjenu po vremenu; tvoj prosjek je glavobolja %s od %s dana.',
             d.k_all, d.n_all)
    else
      case d.category
        when 'drop'   then format('Najavljen pad pritiska (%s hPa).', risk_format_signed(d.pressure_delta))
        when 'rise'   then format('Najavljen rast pritiska (%s hPa).', risk_format_signed(d.pressure_delta))
        when 'stable' then format('Pritisak stabilan (%s hPa).', risk_format_signed(d.pressure_delta))
        when 'high'   then format('Visoka vlažnost (%s %%).', round(d.humidity_avg))
        when 'normal' then format('Uobičajena vlažnost (%s %%).', round(d.humidity_avg))
        when 'swing'  then format('Nagla promjena temperature (%s °C).', risk_format_signed(d.temp_delta))
        when 'calm'   then format('Temperatura bez velikih promjena (%s °C).', risk_format_signed(d.temp_delta))
      end
      || format(' Kod tebe: glavobolja %s od %s takvih dana (inače %s od %s).',
                d.k, d.n, d.k_all - d.k, d.n_all - d.n)
  end as explanation,
  d.mode in ('category', 'fallback') as personalized,
  d.n_all as known_days
from decided d
order by d.day
$$;

revoke execute on function get_risk() from public, anon;
grant execute on function get_risk() to authenticated;
