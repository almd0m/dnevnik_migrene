-- Manual check of the risk numbers for one account. Run in the SQL Editor.
-- Replace the email in all THREE places below.

-- 1) n, k and smoothed per category, computed by hand from daily_checkins + daily_weather
with u as (
  select id from auth.users where email = 'demo@primjer.me'   -- <== email
),
p as (select * from risk_params()),
loc as (select pl.latitude, pl.longitude from profile_locations pl join u on u.id = pl.id),
today as (select (now() at time zone 'Europe/Podgorica')::date as d),
known as (
  select c.had_headache, w.pressure_cat, w.humidity_cat, w.temp_cat
  from daily_checkins c
  join u on u.id = c.user_id
  join daily_weather w on w.day = c.day
  join loc on loc.latitude = w.latitude and loc.longitude = w.longitude
  cross join today t cross join p
  where c.day >= t.d - p.history_days and c.day < t.d
),
tot as (select count(*) as n_all, count(*) filter (where had_headache) as k_all from known),
cats as (
  select 'pressure' as factor, pressure_cat as category, had_headache from known
  union all select 'humidity', humidity_cat, had_headache from known
  union all select 'temp', temp_cat, had_headache from known
)
select c.factor, c.category,
       count(*)                                   as n,
       count(*) filter (where c.had_headache)     as k,
       tot.n_all, tot.k_all,
       round(tot.k_all::numeric / tot.n_all, 3)   as p0,
       round((count(*) filter (where c.had_headache) + p.prior_weight * tot.k_all::numeric / tot.n_all)
             / (count(*) + p.prior_weight), 3)    as smoothed,
       count(*) >= p.min_category_days            as valid
from cats c cross join tot cross join p
where c.category is not null
group by c.factor, c.category, tot.n_all, tot.k_all, p.prior_weight, p.min_category_days
order by c.factor, c.category;

-- 2) Today's and tomorrow's categories at the account's location
select w.day, w.pressure_cat, round(w.pressure_delta, 1) as pressure_delta,
       w.humidity_cat, round(w.humidity_avg) as humidity_avg,
       w.temp_cat, round(w.temp_delta, 1) as temp_delta
from daily_weather w
join profile_locations pl
  on pl.latitude = w.latitude and pl.longitude = w.longitude
where pl.id = (select id from auth.users where email = 'demo@primjer.me')   -- <== email
  and w.day between (now() at time zone 'Europe/Podgorica')::date
                and (now() at time zone 'Europe/Podgorica')::date + 1
order by w.day;

-- 3) get_risk() exactly as the logged-in user would call it (changes nothing)
-- (claims are set before switching role: the authenticated role cannot read auth.users)
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'demo@primjer.me'),   -- <== email
                    'role', 'authenticated')::text, true);
set local role authenticated;
select * from get_risk();
rollback;
