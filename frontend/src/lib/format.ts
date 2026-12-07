import { APP_TIME_ZONE } from "./date";

// Montenegrin names, written out so the output does not depend on the ICU data
// of the browser (some ship ekavian "ponedeljak" for sr-Latn).
const WEEKDAYS = ["Nedjelja", "Ponedjeljak", "Utorak", "Srijeda", "Četvrtak", "Petak", "Subota"];
const MONTHS = [
  "januar",
  "februar",
  "mart",
  "april",
  "maj",
  "jun",
  "jul",
  "avgust",
  "septembar",
  "oktobar",
  "novembar",
  "decembar",
];

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function parseDay(day: string): { y: number; m: number; d: number } {
  const [y, m, d] = day.split("-").map(Number);
  return { y, m, d };
}

/** "2026-12-07" -> "Ponedjeljak" */
export function weekdayName(day: string): string {
  const { y, m, d } = parseDay(day);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "2026-11-30" -> "Nedjelja, 30. novembar" */
export function formatDayHuman(day: string): string {
  const { m, d } = parseDay(day);
  return `${weekdayName(day)}, ${d}. ${MONTHS[m - 1]}`;
}

/** (2026, 11) -> "Novembar 2026" */
export function formatMonthTitle(year: number, month: number): string {
  return `${capitalize(MONTHS[month - 1])} ${year}`;
}

export function monthName(month: number): string {
  return MONTHS[month - 1];
}

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Wall-clock time in Podgorica: "14:05" */
export function formatTime(date: Date | string): string {
  return timeFormatter.format(typeof date === "string" ? new Date(date) : date);
}

/** Hour 0-23 in Podgorica. */
export function podgoricaHour(now: Date): number {
  return Number(formatTime(now).slice(0, 2));
}

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Dobro jutro";
  if (hour >= 12 && hour < 18) return "Dobar dan";
  return "Dobro veče";
}

/** Montenegrin decimal comma: 5.25 -> "5,3" (digits = 1). */
export function formatDecimal(v: number, digits = 1): string {
  return v.toFixed(digits).replace(".", ",");
}

/** Signed value with a real minus: 0.4 -> "+0,4", -5.2 -> "−5,2", 0 -> "±0,0". */
export function formatSigned(v: number, digits = 1): string {
  const s = formatDecimal(Math.abs(v), digits);
  const rounded = Number(v.toFixed(digits));
  return rounded > 0 ? `+${s}` : rounded < 0 ? `−${s}` : `±${s}`;
}

/** "prije 12 min", "prije 3 h", "upravo sad" */
export function timeAgo(iso: string, now: Date): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "upravo sad";
  if (minutes < 60) return `prije ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `prije ${hours} h`;
  return `prije ${Math.floor(hours / 24)} dana`;
}

/** "Almedin Mekić" -> "AM", "ana@x.me" -> "AN" */
export function initials(nameOrEmail: string | null | undefined): string {
  const source = (nameOrEmail ?? "").split("@")[0].trim();
  if (!source) return "?";
  const words = source.split(/[\s._-]+/).filter(Boolean);
  const letters =
    words.length >= 2 ? words[0][0] + words[1][0] : source.slice(0, 2);
  return letters.toLocaleUpperCase("sr");
}

/** First name for the greeting: "Almedin Mekić" -> "Almedin". */
export function firstName(name: string | null | undefined): string | null {
  const first = (name ?? "").trim().split(/\s+/)[0];
  return first || null;
}
