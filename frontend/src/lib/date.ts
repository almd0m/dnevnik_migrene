// Calendar days are always computed in this zone — the same one the
// headache_entries -> daily_checkins trigger uses in the database.
export const APP_TIME_ZONE = "Europe/Podgorica";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar day (YYYY-MM-DD) of the given instant in Europe/Podgorica. */
export function podgoricaDay(date: Date): string {
  const parts = dayFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayPodgorica(now: Date = new Date()): string {
  return podgoricaDay(now);
}

const dateTimeFormatter = new Intl.DateTimeFormat("sr-Latn-ME", {
  timeZone: APP_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

export function formatDuration(minutes: number | null): string {
  if (minutes == null) return "još traje";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Calendar arithmetic on "YYYY-MM-DD" strings (no time zone involved). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** "2026-12-07" -> "07.12." */
export function formatDayShort(day: string): string {
  const [, m, d] = day.split("-");
  return `${d}.${m}.`;
}

/** "2026-12-07" -> "07.12.2026." */
export function formatDayLong(day: string): string {
  const [y, m, d] = day.split("-");
  return `${d}.${m}.${y}.`;
}

/** Value for <input type="datetime-local"> in the browser's local time. */
export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}
