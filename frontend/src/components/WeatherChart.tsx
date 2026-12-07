import { useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartPoint } from "../lib/chartData";
import { formatDayHuman, formatSigned } from "../lib/format";

type Mode = "pressure" | "delta";

// Same threshold as risk_params().pressure_drop in the database.
const DROP_THRESHOLD = -3;

/** Recharts writes colours into SVG attributes, so read the CSS variables once. */
function readColors() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    line: v("--chart-line"),
    drop: v("--warn"),
    pain: v("--pain-bar"),
    grid: v("--line"),
    band: v("--surface-2"),
    muted: v("--muted"),
  };
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: ChartPoint }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const status = p.forecast
    ? "Prognoza"
    : p.headache === true
      ? `Glavobolja${p.intensity !== null ? `, jačina ${p.intensity}/10` : ""}`
      : p.headache === false
        ? "Bez glavobolje"
        : "Dan nije upisan";
  return (
    <div className="chart-tooltip">
      <strong>{formatDayHuman(p.day)}</strong>
      <span>
        Pritisak: {p.pressure !== null ? `${p.pressure.toFixed(1).replace(".", ",")} hPa` : "nema podataka"}
      </span>
      {p.pressureDelta !== null && (
        <span className={p.pressureDrop ? "warn-text" : undefined}>
          Promjena: {formatSigned(p.pressureDelta)} hPa{p.pressureDrop ? " (pad)" : ""}
        </span>
      )}
      <span>{status}</span>
    </div>
  );
}

function DropDot(props: { cx?: number; cy?: number; payload?: ChartPoint; fill?: string }) {
  const { cx, cy, payload, fill } = props;
  if (cx === undefined || cy === undefined || !payload?.pressureDrop) return <g />;
  return <circle cx={cx} cy={cy} r={4.5} fill={fill} />;
}

/** "07.12." -> "7.12." */
const tickLabel = (label: string) => {
  const [d, m] = label.split(".");
  return `${Number(d)}.${Number(m)}.`;
};

export default function WeatherChart({ points }: { points: ChartPoint[] }) {
  const [mode, setMode] = useState<Mode>("pressure");
  const [colors] = useState(readColors);

  const hasWeather = points.some((p) => p.pressure !== null);
  const hasHeadache = points.some((p) => p.intensity !== null);
  const forecast = points.filter((p) => p.forecast);
  const dataKey = mode === "pressure" ? "pressure" : "pressureDelta";

  return (
    <section className="card chart-card area-chart">
      <div className="chart-head">
        <div>
          <h2>Vrijeme i glavobolje</h2>
          <p className="card-sub">Zadnjih 30 dana i prognoza</p>
        </div>
        <div className="segmented" role="group" aria-label="Prikaz pritiska">
          <button type="button" aria-pressed={mode === "pressure"} onClick={() => setMode("pressure")}>
            Pritisak
          </button>
          <button type="button" aria-pressed={mode === "delta"} onClick={() => setMode("delta")}>
            Promjena<span className="d-only"> 24 h</span>
          </button>
        </div>
      </div>

      {!hasWeather && !hasHeadache ? (
        <p className="muted chart-empty">
          Još nema podataka za grafik. Vremenski podaci stižu automatski svakog sata nakon podešavanja lokacije.
        </p>
      ) : (
        <>
          <div
            className="chart"
            role="img"
            aria-label="Grafik: dnevni pritisak vazduha i dani sa glavoboljom u posljednjih 30 dana i prognoza"
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="20%">
                <CartesianGrid vertical={false} stroke={colors.grid} strokeDasharray="2 4" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: colors.muted }}
                  tickFormatter={tickLabel}
                  tickLine={false}
                  axisLine={{ stroke: colors.grid }}
                  interval="preserveStartEnd"
                  minTickGap={36}
                />
                <YAxis
                  yAxisId="weather"
                  hide
                  domain={mode === "pressure" ? ["dataMin - 2", "dataMax + 2"] : ["auto", "auto"]}
                />
                <YAxis yAxisId="pain" hide domain={[0, 10]} />
                {forecast.length > 0 && (
                  <ReferenceArea
                    yAxisId="weather"
                    x1={forecast[0].label}
                    x2={forecast[forecast.length - 1].label}
                    fill={colors.band}
                    fillOpacity={1}
                    ifOverflow="extendDomain"
                    label={{ value: "prognoza", position: "insideTop", fontSize: 11, fill: colors.muted }}
                  />
                )}
                {mode === "delta" && (
                  <ReferenceLine
                    yAxisId="weather"
                    y={DROP_THRESHOLD}
                    stroke={colors.drop}
                    strokeDasharray="4 3"
                    label={{ value: "pad", position: "insideBottomLeft", fontSize: 11, fill: colors.drop }}
                  />
                )}
                <Bar
                  yAxisId="pain"
                  dataKey="intensity"
                  fill={colors.pain}
                  maxBarSize={12}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="weather"
                  type={mode === "pressure" ? "monotone" : "linear"}
                  dataKey={dataKey}
                  stroke={colors.line}
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                  dot={<DropDot fill={colors.drop} />}
                  activeDot={{ r: 4, fill: colors.line, stroke: "none" }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: colors.grid }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <ul className="legend">
            <li>
              <span className="swatch swatch-line" />
              {mode === "pressure" ? "Pritisak (hPa)" : "Promjena za 24 h (hPa)"}
            </li>
            <li>
              <span className="swatch swatch-dot" />
              Pad ≥ 3 hPa
            </li>
            <li>
              <span className="swatch swatch-bar" />
              <span>
                Glavobolja<span className="d-only"> (visina = jačina)</span>
              </span>
            </li>
          </ul>
          {!hasWeather && <p className="muted small">Za tvoju lokaciju još nema vremenskih podataka.</p>}
        </>
      )}
    </section>
  );
}
