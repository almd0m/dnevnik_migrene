import { addDays, podgoricaDay } from "./date";
import { TRIGGERS } from "./options";

// Month view of the history page. All days are Europe/Podgorica calendar days,
// the same rule the database trigger uses for daily_checkins.

export type CalendarCheckin = { day: string; had_headache: boolean };
export type CalendarEntry = { started_at: string; intensity: number; triggers?: string[] };

export type DayStatus = "headache" | "clear" | "unknown" | "future";

export type CalendarDay = {
  day: string; // YYYY-MM-DD
  date: number; // 1..31
  status: DayStatus;
  intensity: number | null; // strongest entry that day; null if none
  isToday: boolean;
};

/** null = empty cell before the 1st (weeks start on Monday). */
export type CalendarCell = CalendarDay | null;

export type YearMonth = { year: number; month: number }; // month 1-12

const pad = (n: number) => String(n).padStart(2, "0");

export function monthOf(day: string): YearMonth {
  const [year, month] = day.split("-").map(Number);
  return { year, month };
}

export function shiftMonth({ year, month }: YearMonth, n: number): YearMonth {
  const index = year * 12 + (month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function compareMonths(a: YearMonth, b: YearMonth): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

export function daysInMonth({ year, month }: YearMonth): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function firstDayOf({ year, month }: YearMonth): string {
  return `${year}-${pad(month)}-01`;
}

export function lastDayOf(ym: YearMonth): string {
  return `${ym.year}-${pad(ym.month)}-${pad(daysInMonth(ym))}`;
}

/** Strongest intensity per Podgorica day. */
export function intensityByDay(entries: CalendarEntry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) {
    const day = podgoricaDay(new Date(e.started_at));
    map.set(day, Math.max(map.get(day) ?? -1, e.intensity));
  }
  return map;
}

export function buildMonth(
  ym: YearMonth,
  today: string,
  checkins: CalendarCheckin[],
  entries: CalendarEntry[],
): CalendarCell[] {
  const checkinByDay = new Map(checkins.map((c) => [c.day, c.had_headache]));
  const strongest = intensityByDay(entries);

  const first = firstDayOf(ym);
  const [y, m] = [ym.year, ym.month];
  const weekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = Sunday
  const leading = (weekday + 6) % 7; // Monday-first

  const cells: CalendarCell[] = Array.from({ length: leading }, () => null);
  for (let i = 0; i < daysInMonth(ym); i++) {
    const day = addDays(first, i);
    const intensity = strongest.get(day) ?? null;
    const confirmed = checkinByDay.get(day);
    let status: DayStatus;
    if (day > today) status = "future";
    else if (intensity !== null || confirmed === true) status = "headache";
    else if (confirmed === false) status = "clear";
    else status = "unknown";
    cells.push({ day, date: i + 1, status, intensity, isToday: day === today });
  }
  return cells;
}

export type MonthStats = {
  headacheDays: number;
  entryCount: number;
  averageIntensity: number | null; // over entries in the month
  topTrigger: string | null; // trigger code; ties go to the earlier one in TRIGGERS
};

export function monthStats(
  ym: YearMonth,
  checkins: CalendarCheckin[],
  entries: CalendarEntry[],
): MonthStats {
  const first = firstDayOf(ym);
  const last = lastDayOf(ym);
  const inMonth = (day: string) => day >= first && day <= last;

  const monthEntries = entries.filter((e) => inMonth(podgoricaDay(new Date(e.started_at))));
  const headacheDays = new Set<string>();
  for (const c of checkins) if (c.had_headache && inMonth(c.day)) headacheDays.add(c.day);
  for (const e of monthEntries) headacheDays.add(podgoricaDay(new Date(e.started_at)));

  const counts = new Map<string, number>();
  for (const e of monthEntries) for (const t of e.triggers ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  const order = (code: string) => {
    const i = TRIGGERS.findIndex((o) => o.code === code);
    return i === -1 ? TRIGGERS.length : i;
  };
  let topTrigger: string | null = null;
  for (const [code, n] of counts) {
    const best = topTrigger === null ? -1 : counts.get(topTrigger)!;
    if (n > best || (n === best && order(code) < order(topTrigger!))) topTrigger = code;
  }

  const sum = monthEntries.reduce((acc, e) => acc + e.intensity, 0);
  return {
    headacheDays: headacheDays.size,
    entryCount: monthEntries.length,
    averageIntensity: monthEntries.length > 0 ? sum / monthEntries.length : null,
    topTrigger,
  };
}
