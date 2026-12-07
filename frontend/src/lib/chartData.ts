import { addDays, formatDayShort, podgoricaDay } from "./date";

// Rows as they come from Supabase. Postgres numeric may arrive as a string.
export type DailyWeatherRow = {
  day: string;
  pressure_avg: number | string | null;
  pressure_delta: number | string | null;
  pressure_cat: string | null;
};

export type ChartEntryRow = { started_at: string; intensity: number };
export type ChartCheckinRow = { day: string; had_headache: boolean };

export type ChartPoint = {
  day: string; // YYYY-MM-DD (Europe/Podgorica)
  label: string; // "07.12."
  pressure: number | null; // daily average, hPa
  pressureDelta: number | null; // vs previous day, hPa
  pressureDrop: boolean; // same rule as get_risk(): pressure_cat = 'drop'
  intensity: number | null; // strongest headache of the day; null = no entry
  headache: boolean | null; // null = day not confirmed either way
  forecast: boolean; // after today
};

export type ChartInput = {
  today: string;
  pastDays?: number; // including today
  forecastDays?: number;
  weather: DailyWeatherRow[];
  entries: ChartEntryRow[];
  checkins: ChartCheckinRow[];
};

export const PAST_DAYS = 30;
export const FORECAST_DAYS = 2;

function toNumber(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "string" ? Number(v) : v;
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
}

/** First day shown on the chart. */
export function chartStartDay(today: string, pastDays = PAST_DAYS): string {
  return addDays(today, -(pastDays - 1));
}

/** One point per calendar day, oldest first; days without data get nulls. */
export function buildChartData({
  today,
  pastDays = PAST_DAYS,
  forecastDays = FORECAST_DAYS,
  weather,
  entries,
  checkins,
}: ChartInput): ChartPoint[] {
  const weatherByDay = new Map(weather.map((w) => [w.day, w]));
  const checkinByDay = new Map(checkins.map((c) => [c.day, c.had_headache]));

  const maxIntensity = new Map<string, number>();
  for (const e of entries) {
    const day = podgoricaDay(new Date(e.started_at));
    maxIntensity.set(day, Math.max(maxIntensity.get(day) ?? -1, e.intensity));
  }

  const points: ChartPoint[] = [];
  const first = chartStartDay(today, pastDays);
  for (let i = 0; i < pastDays + forecastDays; i++) {
    const day = addDays(first, i);
    const w = weatherByDay.get(day);
    const forecast = day > today;
    const intensity = forecast ? null : (maxIntensity.get(day) ?? null);
    points.push({
      day,
      label: formatDayShort(day),
      pressure: toNumber(w?.pressure_avg),
      pressureDelta: toNumber(w?.pressure_delta),
      pressureDrop: w?.pressure_cat === "drop",
      intensity,
      headache: forecast ? null : intensity !== null ? true : (checkinByDay.get(day) ?? null),
      forecast,
    });
  }
  return points;
}

export type ChartSummary = {
  headacheDays: number;
  knownDays: number;
  dropKnown: number; // confirmed days with a pressure drop
  dropHeadache: number;
  otherKnown: number; // confirmed days without a pressure drop (incl. no weather data)
  otherHeadache: number;
  hasWeather: boolean;
};

/** Counts over past days only (forecast days are never "known"). */
export function summarize(points: ChartPoint[]): ChartSummary {
  const s: ChartSummary = {
    headacheDays: 0,
    knownDays: 0,
    dropKnown: 0,
    dropHeadache: 0,
    otherKnown: 0,
    otherHeadache: 0,
    hasWeather: points.some((p) => p.pressure !== null),
  };
  for (const p of points) {
    if (p.forecast || p.headache === null) continue;
    s.knownDays++;
    const sick = p.headache ? 1 : 0;
    s.headacheDays += sick;
    if (p.pressureDrop) {
      s.dropKnown++;
      s.dropHeadache += sick;
    } else {
      s.otherKnown++;
      s.otherHeadache += sick;
    }
  }
  return s;
}

/** Whole percent, or null when there is nothing to divide by. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/** Bar colour by intensity (0-10). */
export function intensityColor(intensity: number): string {
  if (intensity <= 3) return "#ffa8a8";
  if (intensity <= 6) return "#f03e3e";
  return "#a51111";
}
