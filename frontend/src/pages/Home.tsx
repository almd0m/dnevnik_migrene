import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { Icon, type IconName } from "../components/Icon";
import { RiskBackdrop, RiskRing } from "../components/Illustrations";
import { buildChartData, summarize, type ChartPoint } from "../lib/chartData";
import { formatDuration, podgoricaDay, todayPodgorica } from "../lib/date";
import { optionLabel } from "../lib/entries";
import {
  firstName,
  formatDayHuman,
  formatSigned,
  greeting,
  initials,
  podgoricaHour,
  timeAgo,
} from "../lib/format";
import {
  loadChartSource,
  loadLastFetch,
  loadLocation,
  loadRecentReadings,
  type ChartSource,
} from "../lib/homeData";
import { TRIGGERS } from "../lib/options";
import { buildOutlook, dropWarning, trendArrow, type DayOutlook } from "../lib/outlook";
import { patternText } from "../lib/pattern";
import { formatProbability, riskClass, riskLabel } from "../lib/risk";
import { supabase } from "../lib/supabase";
import { currentConditions, humidityLabel, pressureTrend, type CurrentConditions } from "../lib/weatherNow";
import { useRisk } from "../risk/RiskProvider";

// Recharts is large; everything else on the page must not wait for it.
const WeatherChart = lazy(() => import("../components/WeatherChart"));

type RecentEntry = {
  id: string;
  started_at: string;
  duration_minutes: number | null;
  intensity: number;
  medication: string | null;
  triggers: string[];
};

type WeatherState = {
  chart: ChartSource | null;
  now: CurrentConditions | null;
  lastFetch: string | null;
  error: string | null;
  loaded: boolean;
};

// ---------- risk ----------

function splitExplanation(text: string): [string, string] {
  const i = text.indexOf(". ");
  return i === -1 ? [text, ""] : [text.slice(0, i + 1), text.slice(i + 2)];
}

function RiskHero() {
  const { rows, error } = useRisk();
  const today = rows?.find((r) => r.day === todayPodgorica());
  const tone = riskClass(today?.level ?? null);
  const percent = today ? formatProbability(today.probability) : null;
  const probability = today?.probability === null || today?.probability === undefined ? null : Number(today.probability);
  const [first, rest] = splitExplanation(today?.explanation ?? "");

  return (
    <section className={`card risk-hero area-hero tone-${tone}`}>
      <RiskBackdrop />
      <div className="risk-hero-body">
        <RiskRing probability={probability} tone={tone} text={percent?.replace(" ", "") ?? "—"} />
        <div className="risk-hero-text">
          <div className="eyebrow">
            RIZIK<span className="d-only"> OD MIGRENE</span> DANAS
          </div>
          {error ? (
            <p className="error">Procjena nije učitana: {error}</p>
          ) : !rows ? (
            <p className="muted">Računam procjenu…</p>
          ) : (
            <>
              <div className="risk-level">{riskLabel(today?.level ?? null)}</div>
              <p className="risk-first">{first || "Nema procjene za danas."}</p>
            </>
          )}
        </div>
      </div>
      {rest && <p className="risk-rest">{rest}</p>}
    </section>
  );
}

const TREND_ICON: Record<string, IconName> = { drop: "rain", rise: "sun", stable: "cloud" };

function Outlook({ days }: { days: DayOutlook[] | null }) {
  const warning = days ? dropWarning(days) : null;
  return (
    <section className="outlook area-days">
      <h2>Naredni dani</h2>
      {!days ? (
        <p className="muted small">Učitavam…</p>
      ) : (
        <div className="outlook-list">
          {days.map((d) => (
            <div key={d.day} className={`outlook-day tone-${riskClass(d.level)}`}>
              <span className="outlook-label">{d.label}</span>
              <Icon
                name={TREND_ICON[d.trend ?? "stable"]}
                size={28}
                strokeWidth={1.6}
                className="outlook-icon"
              />
              <span className="outlook-pressure">
                {d.pressure !== null ? `${Math.round(d.pressure)} hPa ${trendArrow(d.delta)}` : "bez podataka"}
              </span>
              <span className="outlook-level">
                <span className="dot" />
                {riskLabel(d.level)}
              </span>
            </div>
          ))}
        </div>
      )}
      {warning && <p className="outlook-warning">{warning}</p>}
    </section>
  );
}

// ---------- check-in ----------

// undefined = still loading, null = no check-in row (unknown day)
type TodayState = boolean | null | undefined;

function CheckinCard({
  state,
  saving,
  justSaved,
  onOk,
}: {
  state: TodayState;
  saving: boolean;
  justSaved: boolean;
  onOk: () => void;
}) {
  return (
    <section className="card checkin area-checkin">
      <h2>Kako ti je glava danas?</h2>
      <p className="card-sub">
        <span className="m-only">Jedan dodir je dovoljan. Detalje možeš dodati kasnije.</span>
        <span className="d-only">Jedan klik. Detalje dodaješ kasnije.</span>
      </p>
      <div className="checkin-spacer" />
      <div className="checkin-buttons">
        <button
          type="button"
          className={`btn-ok${state === false ? " is-done" : ""}`}
          onClick={onOk}
          disabled={state !== null || saving}
          aria-pressed={state === false}
        >
          <Icon name="check" size={22} />
          Dobro sam
        </button>
        <Link to="/entries/new" className="btn-pain">
          <Icon name="pain" size={22} />
          Boli me
        </Link>
      </div>
      {state === false && (
        <p className="checkin-note ok" role="status">
          {justSaved ? "Zabilježeno. Dan bez glavobolje, svaka čast." : "Današnji dan je upisan bez glavobolje."}
        </p>
      )}
      {state === true && <p className="checkin-note">Za danas je već upisana glavobolja.</p>}
    </section>
  );
}

// ---------- current weather ----------

function NowTiles({ now, loaded }: { now: CurrentConditions | null; loaded: boolean }) {
  const dash = loaded ? "—" : "…";
  const pressureSub = now?.pressureChange24h != null ? pressureTrend(now.pressureChange24h) : null;
  return (
    <section className="now-tiles area-now" aria-label="Trenutno vrijeme">
      <div className="tile">
        <div className="tile-label">Pritisak</div>
        <div className="tile-value">{now?.pressure != null ? Math.round(now.pressure) : dash}</div>
        <div className="tile-sub">hPa{pressureSub ? ` · ${pressureSub}` : ""}</div>
      </div>
      <div className="tile">
        <div className="tile-label">Temperatura</div>
        <div className="tile-value">{now?.temperature != null ? `${Math.round(now.temperature)}°` : dash}</div>
        <div className="tile-sub">
          {now?.temperatureChange24h != null ? `${formatSigned(now.temperatureChange24h, 0)}° za 24 h` : " "}
        </div>
      </div>
      <div className="tile">
        <div className="tile-label">Vlažnost</div>
        <div className="tile-value">{now?.humidity != null ? `${Math.round(now.humidity)}%` : dash}</div>
        <div className="tile-sub">{humidityLabel(now?.humidity ?? null) ?? " "}</div>
      </div>
    </section>
  );
}

// ---------- pattern + recent ----------

function PatternCard({ points }: { points: ChartPoint[] | null }) {
  return (
    <section className="card pattern area-pattern">
      <div className="pattern-icon">
        <Icon name="bulb" size={22} strokeWidth={1.8} />
      </div>
      <div>
        <h2>Tvoj obrazac</h2>
        <p>{points ? patternText(summarize(points)) : "Učitavam…"}</p>
      </div>
    </section>
  );
}

function entryMeta(e: RecentEntry): string {
  const parts = [formatDuration(e.duration_minutes)];
  if (e.medication) parts.push(e.medication);
  else if (e.triggers.length > 0) parts.push(e.triggers.slice(0, 2).map((t) => optionLabel(TRIGGERS, t).toLowerCase()).join(", "));
  return parts.join(" · ");
}

function RecentEntries({ entries }: { entries: RecentEntry[] | null }) {
  return (
    <section className="recent area-recent">
      <div className="section-head">
        <h2>Posljednji unosi</h2>
        <Link to="/entries" className="section-link">
          Svi unosi
        </Link>
      </div>
      {entries === null ? (
        <p className="muted small">Učitavam…</p>
      ) : entries.length === 0 ? (
        <p className="muted">Još nema unosa. Kad te zaboli, dodirni „Boli me“.</p>
      ) : (
        <div className="recent-list">
          {entries.map((e) => (
            <Link key={e.id} to={`/entries/${e.id}/edit`} className="recent-item">
              <span className="intensity-badge">{e.intensity}</span>
              <span className="recent-date">{formatDayHuman(podgoricaDay(new Date(e.started_at)))}</span>
              <span className="recent-meta">{entryMeta(e)}</span>
              <Icon name="forward" size={18} className="recent-chevron" />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------- page ----------

export function Home() {
  const { session, profile } = useAuth();
  const userId = session!.user.id;
  const { rows: risk } = useRisk();

  const [today, setToday] = useState(() => todayPodgorica());
  const [hadHeadache, setHadHeadache] = useState<TodayState>(undefined);
  const [entries, setEntries] = useState<RecentEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [now] = useState(() => new Date());
  const [weather, setWeather] = useState<WeatherState>({
    chart: null,
    now: null,
    lastFetch: null,
    error: null,
    loaded: false,
  });

  const loadDay = useCallback(async () => {
    const day = todayPodgorica();
    const [checkin, recent] = await Promise.all([
      supabase.from("daily_checkins").select("had_headache").eq("user_id", userId).eq("day", day).maybeSingle(),
      supabase
        .from("headache_entries")
        .select("id, started_at, duration_minutes, intensity, medication, triggers")
        .eq("user_id", userId)
        .order("started_at", { ascending: false })
        .limit(3),
    ]);
    setToday(day);
    const err = checkin.error ?? recent.error;
    setError(err ? `Podaci nisu učitani: ${err.message}` : null);
    setHadHeadache(checkin.data ? checkin.data.had_headache : null);
    setEntries(recent.data ?? []);
  }, [userId]);

  useEffect(() => {
    void loadDay();
  }, [loadDay]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loc = await loadLocation(userId);
        const [chart, readings, lastFetch] = await Promise.all([
          loadChartSource(userId, loc),
          loc ? loadRecentReadings(loc) : Promise.resolve([]),
          loc ? loadLastFetch(loc) : Promise.resolve(null),
        ]);
        if (!cancelled) {
          setWeather({
            chart,
            now: currentConditions(readings, new Date()),
            lastFetch,
            error: null,
            loaded: true,
          });
        }
      } catch (e) {
        if (!cancelled) {
          setWeather((w) => ({ ...w, error: e instanceof Error ? e.message : String(e), loaded: true }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function markNoHeadache() {
    setSaving(true);
    // ignoreDuplicates = ON CONFLICT DO NOTHING: never overwrite a day the
    // trigger already marked as a headache day.
    const { error } = await supabase
      .from("daily_checkins")
      .upsert({ user_id: userId, day: today, had_headache: false }, { onConflict: "user_id,day", ignoreDuplicates: true });
    setSaving(false);
    if (error) {
      setError(`Čuvanje nije uspjelo: ${error.message}`);
      return;
    }
    setJustSaved(true);
    await loadDay();
  }

  const points = useMemo(() => (weather.chart ? buildChartData(weather.chart) : null), [weather.chart]);
  const outlook = useMemo(
    () => (risk && weather.chart ? buildOutlook(risk, weather.chart.weather, today) : risk ? buildOutlook(risk, [], today) : null),
    [risk, weather.chart, today],
  );

  const name = firstName(profile?.display_name);
  const place = profile?.location_name ?? "Moja lokacija";

  return (
    <div className="home">
      <header className="home-head">
        <div>
          <div className="home-date">
            {formatDayHuman(today)}
            <span className="m-only"> · {place}</span>
          </div>
          <h1>
            {greeting(podgoricaHour(now))}
            {name ? `, ${name}` : ""}
          </h1>
        </div>
        <Link to="/settings" className="avatar m-only" aria-label="Profil">
          {initials(profile?.display_name ?? session?.user.email)}
        </Link>
        <Link to="/settings" className="place-pill d-only">
          <Icon name="pin" size={16} className="accent" />
          {place}
          {weather.lastFetch && ` · osvježeno ${timeAgo(weather.lastFetch, now)}`}
        </Link>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {weather.error && (
        <p className="error" role="alert">
          Vremenski podaci nisu učitani: {weather.error}
        </p>
      )}

      <div className="home-grid">
        <RiskHero />
        <CheckinCard state={hadHeadache} saving={saving} justSaved={justSaved} onOk={() => void markNoHeadache()} />
        <Outlook days={outlook} />
        <NowTiles now={weather.now} loaded={weather.loaded} />
        <Suspense
          fallback={
            <section className="card chart-card area-chart">
              <h2>Vrijeme i glavobolje</h2>
              <p className="muted">Učitavam grafik…</p>
            </section>
          }
        >
          {points ? (
            <WeatherChart points={points} />
          ) : (
            <section className="card chart-card area-chart">
              <h2>Vrijeme i glavobolje</h2>
              <p className="muted">{weather.loaded ? "Grafik nije dostupan." : "Učitavam grafik…"}</p>
            </section>
          )}
        </Suspense>
        <PatternCard points={points} />
        <RecentEntries entries={entries} />
      </div>
    </div>
  );
}
