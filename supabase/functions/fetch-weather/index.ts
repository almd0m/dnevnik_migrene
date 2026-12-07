// fetch-weather: pulls hourly weather from Open-Meteo into weather_readings.
//
// CRON mode:     header x-cron-secret == CRON_SECRET -> all profile locations, past_days=1
// BACKFILL mode: user JWT + body {"mode":"backfill"} -> that user's location only, past_days=92
//
// verify_jwt is disabled for this function (see supabase/config.toml), so every
// request is authenticated here.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const HOURLY = "pressure_msl,surface_pressure,temperature_2m,relative_humidity_2m";
const FORECAST_DAYS = 3;
const PAST_DAYS = { cron: 1, backfill: 92 } as const;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Mode = keyof typeof PAST_DAYS;
type Location = { latitude: number; longitude: number };

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: CORS });

function serviceKey(): string | undefined {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!keys) return undefined;
  try {
    return JSON.parse(keys).default;
  } catch {
    return undefined;
  }
}

function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// Coordinates come from the profile_locations view, already rounded by Postgres
// to numeric(5,2) — the same rounding weather_readings applies — so no JS rounding.
async function loadLocations(admin: SupabaseClient, userId?: string): Promise<Location[]> {
  let query = admin.from("profile_locations").select("latitude, longitude");
  if (userId) query = query.eq("id", userId);
  const { data, error } = await query;
  if (error) throw new Error(`profile_locations: ${error.message}`);

  const unique = new Map<string, Location>();
  for (const row of data ?? []) {
    const loc = { latitude: Number(row.latitude), longitude: Number(row.longitude) };
    unique.set(`${loc.latitude},${loc.longitude}`, loc);
  }
  return [...unique.values()];
}

async function fetchRows(loc: Location, pastDays: number) {
  const params = new URLSearchParams({
    latitude: String(loc.latitude),
    longitude: String(loc.longitude),
    hourly: HOURLY,
    past_days: String(pastDays),
    forecast_days: String(FORECAST_DAYS),
    timezone: "GMT",
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}: ${await res.text()}`);
  const { hourly: h } = await res.json();

  const fetchedAt = new Date().toISOString();
  // Open-Meteo snaps to its own grid point in the response; we store the requested
  // (profile) coordinates so the rows match profiles and the UNIQUE key.
  // Times come back without an offset ("2026-11-22T15:00"); they are GMT.
  return (h.time as string[]).map((t, i) => ({
    latitude: loc.latitude,
    longitude: loc.longitude,
    time: `${t}Z`,
    pressure_msl: h.pressure_msl[i],
    surface_pressure: h.surface_pressure[i],
    temperature_2m: h.temperature_2m[i],
    relative_humidity_2m: h.relative_humidity_2m[i],
    fetched_at: fetchedAt,
  }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const key = serviceKey();
  if (!url || !key) {
    return json({ error: "server misconfigured: missing SUPABASE_URL or service key" }, 500);
  }
  const admin = createClient(url, key, { auth: { persistSession: false } });

  let mode: Mode;
  let userId: string | undefined;

  const cronSecret = Deno.env.get("CRON_SECRET") ?? "";
  const givenSecret = req.headers.get("x-cron-secret") ?? "";
  if (cronSecret && givenSecret && safeEqual(givenSecret, cronSecret)) {
    mode = "cron";
  } else {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "unauthorized" }, 401);
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return json({ error: "unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    if (body?.mode !== "backfill") return json({ error: 'expected body {"mode":"backfill"}' }, 400);
    mode = "backfill";
    userId = data.user.id;
  }

  let locations: Location[];
  try {
    locations = await loadLocations(admin, userId);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
  if (locations.length === 0) return json({ mode, locations: 0, rows_upserted: 0, errors: [] });

  let rowsUpserted = 0;
  const errors: { latitude: number; longitude: number; message: string }[] = [];

  for (const loc of locations) {
    try {
      const rows = await fetchRows(loc, PAST_DAYS[mode]);
      const { error } = await admin
        .from("weather_readings")
        .upsert(rows, { onConflict: "latitude,longitude,time" });
      if (error) throw new Error(error.message);
      rowsUpserted += rows.length;
    } catch (e) {
      errors.push({ ...loc, message: (e as Error).message });
    }
  }

  return json({ mode, locations: locations.length, rows_upserted: rowsUpserted, errors });
});
