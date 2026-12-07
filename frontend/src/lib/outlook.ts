import type { DailyWeatherRow } from "./chartData";
import { addDays } from "./date";
import { formatDecimal, weekdayName } from "./format";
import type { RiskLevel, RiskRow } from "./risk";

// "Naredni dani": one card per day returned by get_risk(), with that day's
// average pressure from daily_weather.

export type PressureTrend = "drop" | "rise" | "stable" | null;

export type DayOutlook = {
  day: string;
  label: string; // "Danas", "Sjutra", weekday
  level: RiskLevel | null;
  pressure: number | null;
  delta: number | null;
  trend: PressureTrend; // daily_weather.pressure_cat
};

const num = (v: number | string | null | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function dayLabel(day: string, today: string): string {
  if (day === today) return "Danas";
  if (day === addDays(today, 1)) return "Sjutra";
  return weekdayName(day);
}

export function buildOutlook(risk: RiskRow[], weather: DailyWeatherRow[], today: string): DayOutlook[] {
  const byDay = new Map(weather.map((w) => [w.day, w]));
  return risk.map((r) => {
    const w = byDay.get(r.day);
    const cat = w?.pressure_cat;
    return {
      day: r.day,
      label: dayLabel(r.day, today),
      level: r.level,
      pressure: num(w?.pressure_avg),
      delta: num(w?.pressure_delta),
      trend: cat === "drop" || cat === "rise" || cat === "stable" ? cat : null,
    };
  });
}

/** Arrow for the day-to-day change: ↘ falling, ↗ rising, → about the same (< 1 hPa). */
export function trendArrow(delta: number | null): string {
  if (delta === null) return "";
  if (delta <= -1) return "↘";
  if (delta >= 1) return "↗";
  return "→";
}

const ACCUSATIVE: Record<string, string> = {
  Ponedjeljak: "ponedjeljak",
  Utorak: "utorak",
  Srijeda: "srijedu",
  Četvrtak: "četvrtak",
  Petak: "petak",
  Subota: "subotu",
  Nedjelja: "nedjelju",
};

/** Warning under the cards for the first day with a forecast pressure drop. */
export function dropWarning(days: DayOutlook[]): string | null {
  const d = days.find((x) => x.trend === "drop" && x.delta !== null);
  if (!d || d.delta === null) return null;
  const amount = formatDecimal(Math.abs(d.delta));
  const when = d.label === "Danas" || d.label === "Sjutra" ? d.label : `U ${ACCUSATIVE[d.label] ?? d.label}`;
  return `${when} se najavljuje pad pritiska od ${amount} hPa. Ponesi lijek i spavaj na vrijeme.`;
}
