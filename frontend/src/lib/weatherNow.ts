// Current conditions from the hourly weather_readings rows (newest reading not in the future).

export type HourlyReading = {
  time: string;
  pressure_msl: number | null;
  temperature_2m: number | null;
  relative_humidity_2m: number | null;
  fetched_at: string;
};

export type CurrentConditions = {
  time: string;
  pressure: number | null;
  temperature: number | null;
  humidity: number | null;
  pressureChange24h: number | null;
  temperatureChange24h: number | null;
  fetchedAt: string;
};

const HOUR = 3_600_000;

export function currentConditions(readings: HourlyReading[], now: Date): CurrentConditions | null {
  const past = readings
    .filter((r) => new Date(r.time).getTime() <= now.getTime())
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  const current = past[0];
  if (!current) return null;
  const dayBefore = new Date(current.time).getTime() - 24 * HOUR;
  const prior = past.find((r) => new Date(r.time).getTime() === dayBefore);
  const diff = (a: number | null, b: number | null | undefined) =>
    a === null || b === null || b === undefined ? null : a - b;
  const fetchedAt = readings.reduce((max, r) => (r.fetched_at > max ? r.fetched_at : max), current.fetched_at);
  return {
    time: current.time,
    pressure: current.pressure_msl,
    temperature: current.temperature_2m,
    humidity: current.relative_humidity_2m,
    pressureChange24h: diff(current.pressure_msl, prior?.pressure_msl),
    temperatureChange24h: diff(current.temperature_2m, prior?.temperature_2m),
    fetchedAt,
  };
}

/** Same thresholds as risk_params(): drop <= -3 hPa, rise >= +3 hPa. */
export function pressureTrend(change: number | null): string | null {
  if (change === null) return null;
  if (change <= -3) return "pada";
  if (change >= 3) return "raste";
  return "stabilan";
}

/** risk_params().humidity_high = 80 %. */
export function humidityLabel(humidity: number | null): string | null {
  if (humidity === null) return null;
  return humidity >= 80 ? "visoka" : "uobičajena";
}
