import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  Cell,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../auth/AuthProvider";
import {
  buildChartData,
  chartStartDay,
  FORECAST_DAYS,
  intensityColor,
  percent,
  summarize,
  type ChartCheckinRow,
  type ChartEntryRow,
  type ChartPoint,
  type DailyWeatherRow,
} from "../lib/chartData";
import { addDays, formatDayLong, todayPodgorica } from "../lib/date";
import { supabase } from "../lib/supabase";

type Mode = "pressure" | "delta";

type Loaded = {
  today: string;
  weather: DailyWeatherRow[];
  entries: ChartEntryRow[];
  checkins: ChartCheckinRow[];
};

const LINE_COLOR = "#3b5bdb";
const DROP_COLOR = "#e8590c";
const GRID_COLOR = "#d9dee6";
const MUTED = "#5d6675";
// Same threshold as risk_params().pressure_drop in the database.
const DROP_THRESHOLD = -3;

async function loadChartData(userId: string): Promise<Loaded> {
  const today = todayPodgorica();
  const from = chartStartDay(today);
  const to = addDays(today, FORECAST_DAYS);

  // Coordinates rounded by Postgres exactly like weather_readings.
  const loc = await supabase
    .from("profile_locations")
    .select("latitude, longitude")
    .eq("id", userId)
    .maybeSingle();
  if (loc.error) throw new Error(loc.error.message);

  const [weather, entries, checkins] = await Promise.all([
    loc.data
      ? supabase
          .from("daily_weather")
          .select("day, pressure_avg, pressure_delta, pressure_cat")
          .eq("latitude", loc.data.latitude)
          .eq("longitude", loc.data.longitude)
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

function signed(v: number): string {
  const s = Math.abs(v).toFixed(1).replace(".", ",");
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : `±${s}`;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: ChartPoint }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const status =
    p.forecast
      ? "Prognoza"
      : p.headache === true
        ? `Glavobolja, intenzitet ${p.intensity ?? "?"}/10`
        : p.headache === false
          ? "Bez glavobolje"
          : "Dan nije potvrđen";
  return (
    <div className="chart-tooltip">
      <strong>{formatDayLong(p.day)}</strong>
      <span>
        Pritisak: {p.pressure !== null ? `${p.pressure.toFixed(1).replace(".", ",")} hPa` : "nema podataka"}
      </span>
      {p.pressureDelta !== null && (
        <span className={p.pressureDrop ? "drop" : undefined}>
          Promjena: {signed(p.pressureDelta)} hPa{p.pressureDrop ? " (pad)" : ""}
        </span>
      )}
      <span>{status}</span>
    </div>
  );
}

function DropDot(props: { cx?: number; cy?: number; payload?: ChartPoint }) {
  const { cx, cy, payload } = props;
  if (cx === undefined || cy === undefined || !payload?.pressureDrop) return <g />;
  return <circle cx={cx} cy={cy} r={4.5} fill={DROP_COLOR} stroke="#fff" strokeWidth={1.5} />;
}

function Summary({ points }: { points: ChartPoint[] }) {
  const s = summarize(points);
  if (s.knownDays === 0) {
    return (
      <p className="muted small">
        Još nema potvrđenih dana u posljednjih 30 dana. Unesi glavobolju ili potvrdi dan bez
        glavobolje i ovdje će se pojaviti poređenje sa vremenom.
      </p>
    );
  }
  const dropPct = percent(s.dropHeadache, s.dropKnown);
  const otherPct = percent(s.otherHeadache, s.otherKnown);
  return (
    <p className="chart-summary">
      Glavobolja u <strong>{s.headacheDays}</strong> od {s.knownDays} potvrđenih dana.
      {s.dropKnown > 0 && (
        <>
          {" "}
          Na dane sa padom pritiska: <strong>{s.dropHeadache} od {s.dropKnown}</strong> ({dropPct} %)
        </>
      )}
      {s.dropKnown > 0 && s.otherKnown > 0 && (
        <>
          , ostali dani: <strong>{s.otherHeadache} od {s.otherKnown}</strong> ({otherPct} %)
        </>
      )}
      {s.dropKnown > 0 && "."}
    </p>
  );
}

export default function WeatherChart() {
  const { session } = useAuth();
  const userId = session!.user.id;
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadChartData(userId).then(
      (d) => {
        if (!cancelled) setData(d);
      },
      (e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const points = useMemo(() => (data ? buildChartData(data) : []), [data]);

  if (error) {
    return (
      <section className="card">
        <h2>Vrijeme i glavobolje</h2>
        <p className="error">Grafik nije učitan: {error}</p>
      </section>
    );
  }
  if (!data) {
    return (
      <section className="card">
        <h2>Vrijeme i glavobolje</h2>
        <p className="muted">Učitavam grafik…</p>
      </section>
    );
  }

  return <WeatherChartView points={points} today={data.today} />;
}

/** Presentational part: renders prepared points, no data loading. */
export function WeatherChartView({
  points,
  today,
  defaultMode = "pressure",
}: {
  points: ChartPoint[];
  today: string;
  defaultMode?: Mode;
}) {
  const [mode, setMode] = useState<Mode>(defaultMode);

  const hasWeather = points.some((p) => p.pressure !== null);
  const hasHeadache = points.some((p) => p.intensity !== null);
  const todayLabel = points.find((p) => p.day === today)?.label;
  const forecast = points.filter((p) => p.forecast);
  const dataKey = mode === "pressure" ? "pressure" : "pressureDelta";

  return (
    <section className="card">
      <div className="chart-head">
        <h2>Vrijeme i glavobolje (30 dana)</h2>
        <div className="segmented" role="group" aria-label="Prikaz pritiska">
          <button
            type="button"
            aria-pressed={mode === "pressure"}
            onClick={() => setMode("pressure")}
          >
            Pritisak
          </button>
          <button type="button" aria-pressed={mode === "delta"} onClick={() => setMode("delta")}>
            Promjena 24h
          </button>
        </div>
      </div>

      {!hasWeather && !hasHeadache ? (
        <p className="muted">
          Još nema podataka za grafik. Vremenski podaci se učitavaju automatski svakog sata
          nakon podešavanja lokacije.
        </p>
      ) : (
        <>
          <div
            className="chart"
            role="img"
            aria-label="Grafik: dnevni pritisak vazduha i dani sa glavoboljom u posljednjih 30 dana"
          >
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={points} margin={{ top: 16, right: 4, bottom: 0, left: -8 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: MUTED }}
                  tickLine={false}
                  axisLine={{ stroke: GRID_COLOR }}
                  interval="preserveStartEnd"
                  minTickGap={16}
                />
                <YAxis
                  yAxisId="weather"
                  tick={{ fontSize: 11, fill: MUTED }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  domain={mode === "pressure" ? ["dataMin - 3", "dataMax + 3"] : ["auto", "auto"]}
                  allowDecimals={false}
                  tickFormatter={(v: number) => String(Math.round(v))}
                />
                <YAxis
                  yAxisId="pain"
                  orientation="right"
                  domain={[0, 10]}
                  ticks={[0, 5, 10]}
                  tick={{ fontSize: 11, fill: MUTED }}
                  tickLine={false}
                  axisLine={false}
                  width={24}
                />
                {forecast.length > 0 && (
                  <ReferenceArea
                    yAxisId="weather"
                    x1={forecast[0].label}
                    x2={forecast[forecast.length - 1].label}
                    fill={GRID_COLOR}
                    fillOpacity={0.45}
                    label={{ value: "Prognoza", position: "insideBottom", fontSize: 11, fill: MUTED }}
                  />
                )}
                {todayLabel && (
                  <ReferenceLine
                    yAxisId="weather"
                    x={todayLabel}
                    stroke={MUTED}
                    strokeDasharray="3 3"
                  />
                )}
                {mode === "delta" && (
                  <>
                    <ReferenceLine yAxisId="weather" y={0} stroke={GRID_COLOR} />
                    <ReferenceLine
                      yAxisId="weather"
                      y={DROP_THRESHOLD}
                      stroke={DROP_COLOR}
                      strokeDasharray="4 3"
                      label={{ value: "pad", position: "insideBottomLeft", fontSize: 11, fill: DROP_COLOR }}
                    />
                  </>
                )}
                <Bar yAxisId="pain" dataKey="intensity" barSize={8} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {points.map((p) => (
                    <Cell key={p.day} fill={intensityColor(p.intensity ?? 0)} />
                  ))}
                </Bar>
                <Line
                  yAxisId="weather"
                  type={mode === "pressure" ? "monotone" : "linear"}
                  dataKey={dataKey}
                  stroke={LINE_COLOR}
                  strokeWidth={2}
                  dot={<DropDot />}
                  activeDot={{ r: 4 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Tooltip content={<ChartTooltip />} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <ul className="chart-legend">
            <li>
              <span className="swatch line" />
              {mode === "pressure" ? "Pritisak (hPa, dnevni prosjek)" : "Promjena pritiska u odnosu na prethodni dan (hPa)"}
            </li>
            <li>
              <span className="swatch dot" style={{ background: DROP_COLOR }} />
              Dan sa padom pritiska (≥ 3 hPa)
            </li>
            <li>
              <span className="swatch bar" style={{ background: intensityColor(2) }} />
              <span className="swatch bar" style={{ background: intensityColor(5) }} />
              <span className="swatch bar" style={{ background: intensityColor(9) }} />
              Glavobolja (visina = intenzitet 0–10)
            </li>
          </ul>

          {!hasWeather && (
            <p className="muted small">Za tvoju lokaciju još nema vremenskih podataka.</p>
          )}
          <Summary points={points} />
        </>
      )}
    </section>
  );
}
