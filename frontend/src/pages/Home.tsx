import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { RiskCard } from "../components/RiskCard";
import { formatDateTime, formatDuration, todayPodgorica } from "../lib/date";
import { supabase } from "../lib/supabase";

// Recharts is large; the check-in card must not wait for it.
const WeatherChart = lazy(() => import("../components/WeatherChart"));

type RecentEntry = {
  id: string;
  started_at: string;
  duration_minutes: number | null;
  intensity: number;
};

// undefined = still loading, null = no check-in row (unknown day)
type TodayState = boolean | null | undefined;

export function Home() {
  const { session, profile } = useAuth();
  const userId = session!.user.id;

  const [today, setToday] = useState(() => todayPodgorica());
  const [hadHeadache, setHadHeadache] = useState<TodayState>(undefined);
  const [entries, setEntries] = useState<RecentEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const day = todayPodgorica();
    const [checkin, recent] = await Promise.all([
      supabase
        .from("daily_checkins")
        .select("had_headache")
        .eq("user_id", userId)
        .eq("day", day)
        .maybeSingle(),
      supabase
        .from("headache_entries")
        .select("id, started_at, duration_minutes, intensity")
        .eq("user_id", userId)
        .order("started_at", { ascending: false })
        .limit(5),
    ]);
    setToday(day);
    const err = checkin.error ?? recent.error;
    setError(err ? `Podaci nisu učitani: ${err.message}` : null);
    setHadHeadache(checkin.data ? checkin.data.had_headache : null);
    setEntries(recent.data ?? []);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markNoHeadache() {
    setSaving(true);
    // ignoreDuplicates = ON CONFLICT DO NOTHING: never overwrite a day the
    // trigger already marked as a headache day.
    const { error } = await supabase
      .from("daily_checkins")
      .upsert(
        { user_id: userId, day: today, had_headache: false },
        { onConflict: "user_id,day", ignoreDuplicates: true },
      );
    setSaving(false);
    if (error) {
      setError(`Čuvanje nije uspjelo: ${error.message}`);
      return;
    }
    await load();
  }

  const statusText =
    hadHeadache === undefined
      ? "Učitavam…"
      : hadHeadache === null
        ? "Nepoznato — današnji dan još nije potvrđen."
        : hadHeadache
          ? "Glavobolja"
          : "Bez glavobolje";

  const statusClass =
    hadHeadache === true ? "headache" : hadHeadache === false ? "clear" : "unknown";

  return (
    <>
      <h1>Zdravo{profile?.display_name ? `, ${profile.display_name}` : ""}</h1>
      {profile?.location_name && <p className="muted">Lokacija: {profile.location_name}</p>}

      <RiskCard />

      <section className="card stack">
        <h2>Danas ({today.split("-").reverse().join(".")})</h2>
        <p className={`status ${statusClass}`}>{statusText}</p>
        {error && <p className="error">{error}</p>}

        <div className="actions">
          <button
            className="secondary"
            onClick={() => void markNoHeadache()}
            disabled={hadHeadache !== null || saving}
          >
            Danas bez glavobolje
          </button>
          <Link className="button" to="/entries/new">
            Imam glavobolju
          </Link>
        </div>
        {hadHeadache === true && (
          <p className="muted small">Za danas već postoji unos glavobolje.</p>
        )}
        {hadHeadache === false && <p className="muted small">Današnji dan je potvrđen.</p>}
      </section>

      <Suspense
        fallback={
          <section className="card">
            <h2>Vrijeme i glavobolje</h2>
            <p className="muted">Učitavam grafik…</p>
          </section>
        }
      >
        <WeatherChart />
      </Suspense>

      <section className="card">
        <h2>Posljednji unosi</h2>
        {entries.length === 0 ? (
          <p className="muted">Još nema unosa.</p>
        ) : (
          <>
            <ul className="entries">
              {entries.map((e) => (
                <li key={e.id}>
                  <span>{formatDateTime(e.started_at)}</span>
                  <span className="intensity">{e.intensity}/10</span>
                  <span className="muted">{formatDuration(e.duration_minutes)}</span>
                </li>
              ))}
            </ul>
            <Link className="section-link" to="/entries">
              Svi unosi →
            </Link>
          </>
        )}
      </section>
    </>
  );
}
