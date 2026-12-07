-- Hourly weather fetch: pg_cron -> pg_net -> fetch-weather Edge Function.
-- Vault secrets 'project_url' and 'cron_secret' are created manually in the SQL Editor,
-- never in migrations; this file only reads them by name.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Profile coordinates rounded by Postgres exactly like weather_readings (numeric(5,2)),
-- so the Edge Function never rounds in JS. security_invoker keeps profiles RLS in force
-- for API callers (a user sees only their own row; service role sees all).
create view profile_locations with (security_invoker = true) as
select id,
       latitude::numeric(5,2)  as latitude,
       longitude::numeric(5,2) as longitude
from profiles;

select cron.schedule(
  'fetch-weather-hourly',
  '5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/fetch-weather',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{"mode":"cron"}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
