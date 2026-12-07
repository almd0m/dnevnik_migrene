import {
  chartStartDay,
  FORECAST_DAYS,
  type ChartCheckinRow,
  type ChartEntryRow,
  type DailyWeatherRow,
} from "./chartData";
import { addDays, todayPodgorica } from "./date";
import { supabase } from "./supabase";
import type { HourlyReading } from "./weatherNow";

// Data for the "Danas" page. No Recharts import here, so the page can load data
// while the chart code is still downloading.

export type Location = { latitude: number; longitude: number };

/** Profile coordinates rounded by Postgres exactly like weather_readings. */
export async function loadLocation(userId: string): Promise<Location | null> {
  const { data, error } = await supabase
    .from("profile_locations")
    .select("latitude, longitude")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export type ChartSource = {
  today: string;
  weather: DailyWeatherRow[];
  entries: ChartEntryRow[];
  checkins: ChartCheckinRow[];
};

export async function loadChartSource(userId: string, loc: Location | null): Promise<ChartSource> {
  const today = todayPodgorica();
  const from = chartStartDay(today);
  const to = addDays(today, FORECAST_DAYS);

  const [weather, entries, checkins] = await Promise.all([
    loc
      ? supabase
          .from("daily_weather")
          .select("day, pressure_avg, pressure_delta, pressure_cat")
          .eq("latitude", loc.latitude)
          .eq("longitude", loc.longitude)
          .gte("day", from)
          .lte("day", to)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("headache_entries")
      .select("started_at, intensity")
      .eq("user_id", userId)
      // one extra day: the Podgorica day can start before UTC midnight
      .gte("started_at", `${addDays(from, -1)}T00:00:00Z`),
    supabase.from("daily_checkins").select("day, had_headache").eq("user_id", userId).gte("day", from),
  ]);
  const error = weather.error ?? entries.error ?? checkins.error;
  if (error) throw new Error(error.message);

  return {
    today,
    weather: (weather.data ?? []) as DailyWeatherRow[],
    entries: entries.data ?? [],
    checkins: checkins.data ?? [],
  };
}

/** Hourly readings around now: enough for the newest one and the one 24 h earlier. */
export async function loadRecentReadings(loc: Location, now = new Date()): Promise<HourlyReading[]> {
  const from = new Date(now.getTime() - 26 * 3_600_000).toISOString();
  const to = new Date(now.getTime() + 3_600_000).toISOString();
  const { data, error } = await supabase
    .from("weather_readings")
    .select("time, pressure_msl, temperature_2m, relative_humidity_2m, fetched_at")
    .eq("latitude", loc.latitude)
    .eq("longitude", loc.longitude)
    .gte("time", from)
    .lte("time", to)
    .order("time", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** When the hourly job last stored data for this location. */
export async function loadLastFetch(loc: Location): Promise<string | null> {
  const { data, error } = await supabase
    .from("weather_readings")
    .select("fetched_at")
    .eq("latitude", loc.latitude)
    .eq("longitude", loc.longitude)
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.fetched_at ?? null;
}
