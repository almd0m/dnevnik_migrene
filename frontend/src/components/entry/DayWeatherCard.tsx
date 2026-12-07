import { useEffect, useState } from "react";
import { addDays, formatDayShort } from "../../lib/date";
import { formatSigned } from "../../lib/format";
import { loadLocation } from "../../lib/homeData";
import { supabase } from "../../lib/supabase";

type DayRow = {
  day: string;
  pressure_avg: number | string | null;
  pressure_delta: number | string | null;
  humidity_avg: number | string | null;
  pressure_cat: string | null;
};

const num = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

/** Pressure three days before and after the entry, the entry day marked. */
function Sparkline({ rows, day }: { rows: DayRow[]; day: string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(day, i - 3));
  const values = days.map((d) => num(rows.find((r) => r.day === d)?.pressure_avg));
  const known = values.filter((v): v is number => v !== null);
  if (known.length < 2) return null;
  const min = Math.min(...known) - 1;
  const max = Math.max(...known) + 1;
  const x = (i: number) => (i / 6) * 400;
  const y = (v: number) => 8 + (1 - (v - min) / (max - min)) * 104;
  let path = "";
  values.forEach((v, i) => {
    if (v === null) return;
    path += `${path && values[i - 1] !== null ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
  });
  const mid = values[3];
  return (
    <svg className="day-spark d-only" viewBox="0 0 400 140" role="img" aria-label="Pritisak tri dana prije i poslije glavobolje">
      <line x1="200" y1="0" x2="200" y2="120" className="s-tone" strokeOpacity=".5" strokeDasharray="3 4" />
      <path d={path} fill="none" className="s-tone-text-2 a-draw" strokeWidth="2.4" strokeLinejoin="round" pathLength={1} />
      {mid !== null && <circle cx="200" cy={y(mid)} r="6" className="f-tone" />}
      <text x="0" y="136" fontSize="12" className="f-tone-text">
        {formatDayShort(days[0])}
      </text>
      <text x="200" y="136" textAnchor="middle" fontSize="12" className="f-tone-text-2">
        {formatDayShort(day)}
      </text>
      <text x="400" y="136" textAnchor="end" fontSize="12" className="f-tone-text">
        {formatDayShort(days[6])}
      </text>
    </svg>
  );
}

/** "Vrijeme tog dana": daily_weather of the entry's Podgorica day at the user's location. */
export function DayWeatherCard({ userId, day }: { userId: string; day: string }) {
  const [rows, setRows] = useState<DayRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loc = await loadLocation(userId);
      if (!loc) return [];
      const { data, error } = await supabase
        .from("daily_weather")
        .select("day, pressure_avg, pressure_delta, humidity_avg, pressure_cat")
        .eq("latitude", loc.latitude)
        .eq("longitude", loc.longitude)
        .gte("day", addDays(day, -3))
        .lte("day", addDays(day, 3));
      if (error) throw new Error(error.message);
      return (data ?? []) as DayRow[];
    })().then(
      (r) => !cancelled && setRows(r),
      (e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      cancelled = true;
    };
  }, [userId, day]);

  const row = rows?.find((r) => r.day === day);
  const drop = row?.pressure_cat === "drop";
  const delta = num(row?.pressure_delta);
  const avg = num(row?.pressure_avg);
  const humidity = num(row?.humidity_avg);

  return (
    <section className={`day-weather${drop ? " is-drop" : ""}`} aria-label="Vrijeme tog dana">
      <svg className="day-weather-isobars m-only" viewBox="0 0 350 120" aria-hidden="true">
        <path d="M0 30 C 80 10, 140 60, 220 40 S 320 10, 360 30" fill="none" className="s-tone a-flow-short" strokeOpacity=".25" strokeWidth="1.3" />
        <path d="M0 62 C 80 42, 140 92, 220 72 S 320 42, 360 62" fill="none" className="s-tone a-flow-short" strokeOpacity=".15" strokeWidth="1.3" />
      </svg>
      <div className="eyebrow">VRIJEME TOG DANA</div>
      {error ? (
        <p className="error">Vremenski podaci nisu učitani: {error}</p>
      ) : rows === null ? (
        <p className="day-weather-text">Učitavam…</p>
      ) : !row ? (
        <p className="day-weather-text">Za ovaj dan nema vremenskih podataka za tvoju lokaciju.</p>
      ) : (
        <>
          <div className="day-weather-grid">
            <div>
              <div className="day-weather-value strong">{delta !== null ? formatSigned(delta) : "—"}</div>
              <div className="day-weather-label">hPa za 24 h</div>
            </div>
            <div>
              <div className="day-weather-value">{avg !== null ? Math.round(avg) : "—"}</div>
              <div className="day-weather-label">hPa prosjek</div>
            </div>
            <div>
              <div className="day-weather-value">{humidity !== null ? `${Math.round(humidity)}%` : "—"}</div>
              <div className="day-weather-label">vlažnost</div>
            </div>
          </div>
          <Sparkline rows={rows} day={day} />
          <p className="day-weather-text">
            {drop
              ? "Ovo je bio dan sa padom pritiska. Povezano automatski, ne moraš ništa upisivati."
              : "Tog dana pritisak nije naglo padao. Podaci su povezani automatski."}
          </p>
        </>
      )}
    </section>
  );
}
