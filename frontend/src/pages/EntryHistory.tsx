import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { Icon } from "../components/Icon";
import {
  buildMonth,
  compareMonths,
  firstDayOf,
  lastDayOf,
  monthOf,
  monthStats,
  shiftMonth,
  type CalendarCheckin,
  type YearMonth,
} from "../lib/calendar";
import { formatDuration, podgoricaDay, todayPodgorica } from "../lib/date";
import { ENTRY_COLUMNS, optionLabel, type HeadacheEntry } from "../lib/entries";
import { formatDayHuman, formatDecimal, formatMonthTitle, formatTime, monthName } from "../lib/format";
import { SYMPTOMS, TRIGGERS } from "../lib/options";
import { supabase } from "../lib/supabase";
import { useRisk } from "../risk/RiskProvider";

const MAX_ENTRIES = 500;
const WEEKDAYS = ["Pon", "Uto", "Sri", "Čet", "Pet", "Sub", "Ned"];

function EntryCard({ entry, onDelete }: { entry: HeadacheEntry; onDelete: (id: string) => Promise<string | null> }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    setDeleting(true);
    const err = await onDelete(entry.id);
    // On success the card is removed from the list and unmounts.
    if (err) {
      setError(`Brisanje nije uspjelo: ${err}`);
      setDeleting(false);
      setConfirming(false);
    }
  }

  const day = podgoricaDay(new Date(entry.started_at));
  const meta = [
    entry.duration_minutes === null ? "Još traje" : `Trajala ${formatDuration(entry.duration_minutes)}`,
    entry.medication,
  ]
    .filter(Boolean)
    .join(" · ");
  const tags = [...entry.symptoms.map((c) => optionLabel(SYMPTOMS, c)), ...entry.triggers.map((c) => optionLabel(TRIGGERS, c))];

  return (
    <article className={`entry-card a-rise${confirming ? " is-confirming" : ""}`}>
      <div className="entry-card-head">
        <span className="intensity-badge" title="Jačina">
          {entry.intensity}
        </span>
        <div className="entry-card-title">
          <div className="entry-card-date">
            {formatDayHuman(day)} · {formatTime(entry.started_at)}
          </div>
          <div className="entry-card-meta">{meta}</div>
        </div>
      </div>
      {tags.length > 0 && (
        <div className="tags">
          {tags.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      )}
      {entry.note && <p className="entry-note">{entry.note}</p>}
      {error && <p className="error">{error}</p>}

      {confirming ? (
        <div className="entry-card-confirm" role="alert">
          <span>Obrisati ovaj unos?</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirming(false)} disabled={deleting}>
            Ne
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => void confirmDelete()} disabled={deleting}>
            {deleting ? "Brišem…" : "Obriši"}
          </button>
        </div>
      ) : (
        <div className="entry-card-actions">
          <Link to={`/entries/${entry.id}/edit`} className="btn btn-soft btn-sm">
            Izmijeni
          </Link>
          <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setConfirming(true)}>
            Obriši
          </button>
        </div>
      )}
    </article>
  );
}

function headacheStyle(intensity: number | null): CSSProperties {
  // design: rgba(pain, .45 + intensity * .06) — stronger pain, darker cell
  const alpha = intensity === null ? 0.6 : Math.min(1, 0.45 + intensity * 0.06);
  return { "--cell-alpha": `${Math.round(alpha * 100)}%` } as CSSProperties;
}

export function EntryHistory() {
  const { session } = useAuth();
  const { reload: reloadRisk } = useRisk();
  const userId = session!.user.id;
  const today = todayPodgorica();
  const currentMonth = monthOf(today);

  const [month, setMonth] = useState<YearMonth>(currentMonth);
  const [entries, setEntries] = useState<HeadacheEntry[] | null>(null);
  const [checkins, setCheckins] = useState<CalendarCheckin[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      supabase
        .from("headache_entries")
        .select(ENTRY_COLUMNS)
        .eq("user_id", userId)
        .order("started_at", { ascending: false })
        .limit(MAX_ENTRIES),
      supabase.from("daily_checkins").select("day, had_headache").eq("user_id", userId),
    ]).then(([e, c]) => {
      if (cancelled) return;
      const err = e.error ?? c.error;
      if (err) setError(err.message);
      else {
        setEntries(e.data ?? []);
        setCheckins(c.data ?? []);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function deleteEntry(id: string): Promise<string | null> {
    // RLS limits the delete to the user's own rows; select() tells us whether a row went.
    const { data, error } = await supabase.from("headache_entries").delete().eq("id", id).select("id");
    if (error) return error.message;
    if (!data || data.length === 0) return "unos nije pronađen";
    const removed = entries?.find((e) => e.id === id);
    setEntries((list) => list?.filter((e) => e.id !== id) ?? null);
    if (removed) {
      // mirror the database trigger: a day without entries goes back to "unknown"
      const day = podgoricaDay(new Date(removed.started_at));
      const left = entries?.some((e) => e.id !== id && podgoricaDay(new Date(e.started_at)) === day);
      if (!left) setCheckins((list) => list.filter((c) => c.day !== day));
    }
    reloadRisk();
    return null;
  }

  const cells = useMemo(() => buildMonth(month, today, checkins, entries ?? []), [month, today, checkins, entries]);
  const stats = useMemo(() => monthStats(month, checkins, entries ?? []), [month, checkins, entries]);
  const monthEntries = useMemo(() => {
    const first = firstDayOf(month);
    const last = lastDayOf(month);
    return (entries ?? []).filter((e) => {
      const d = podgoricaDay(new Date(e.started_at));
      return d >= first && d <= last;
    });
  }, [entries, month]);

  const atCurrent = compareMonths(month, currentMonth) >= 0;

  return (
    <div className="history-page">
      <header className="page-head">
        <h1>Istorija</h1>
      </header>
      {error && (
        <p className="error" role="alert">
          Podaci nisu učitani: {error}
        </p>
      )}

      <div className="history-grid">
        <div className="history-main">
          <div className="stat-tiles" aria-label={`Statistika za ${monthName(month.month)}`}>
            <div className="tile">
              <div className="tile-value pain">{stats.headacheDays}</div>
              <div className="tile-sub">dana sa glavoboljom</div>
            </div>
            <div className="tile">
              <div className="tile-value">
                {stats.averageIntensity !== null ? formatDecimal(stats.averageIntensity) : "—"}
              </div>
              <div className="tile-sub">prosječna jačina</div>
            </div>
            <div className="tile">
              <div className="tile-value tile-value-text">
                {stats.topTrigger ? optionLabel(TRIGGERS, stats.topTrigger) : "—"}
              </div>
              <div className="tile-sub">najčešći okidač</div>
            </div>
          </div>

          <section className="card calendar">
            <div className="calendar-head">
              <button
                type="button"
                className="icon-button-filled"
                aria-label="Prethodni mjesec"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
              >
                <Icon name="back" size={18} />
              </button>
              <h2 aria-live="polite">{formatMonthTitle(month.year, month.month)}</h2>
              <button
                type="button"
                className="icon-button-filled"
                aria-label="Sljedeći mjesec"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                disabled={atCurrent}
              >
                <Icon name="forward" size={18} />
              </button>
            </div>
            <div className="calendar-weekdays" aria-hidden="true">
              {WEEKDAYS.map((d) => (
                <span key={d}>
                  <span className="m-only">{d[0]}</span>
                  <span className="d-only">{d}</span>
                </span>
              ))}
            </div>
            <div className="calendar-grid" role="list">
              {cells.map((c, i) =>
                c === null ? (
                  <span key={`pad-${i}`} className="cal-cell cal-pad" aria-hidden="true" />
                ) : (
                  <span
                    key={c.day}
                    role="listitem"
                    className={`cal-cell cal-${c.status}${c.isToday ? " cal-today" : ""}`}
                    style={c.status === "headache" ? headacheStyle(c.intensity) : undefined}
                    title={
                      c.status === "headache"
                        ? `Glavobolja${c.intensity !== null ? `, jačina ${c.intensity}` : ""}`
                        : c.status === "clear"
                          ? "Bez glavobolje"
                          : c.status === "unknown"
                            ? "Nije upisano"
                            : undefined
                    }
                    aria-label={`${c.date}. ${monthName(month.month)}: ${
                      c.status === "headache"
                        ? "glavobolja"
                        : c.status === "clear"
                          ? "bez glavobolje"
                          : c.status === "unknown"
                            ? "nije upisano"
                            : "još nije došao"
                    }`}
                  >
                    {c.date}
                  </span>
                ),
              )}
            </div>
            <ul className="legend calendar-legend">
              <li>
                <span className="swatch swatch-clear" />
                Bez glavobolje
              </li>
              <li>
                <span className="swatch swatch-headache" />
                <span>
                  Glavobolja<span className="d-only"> (tamnije = jače)</span>
                </span>
              </li>
              <li>
                <span className="swatch swatch-unknown" />
                Nije upisano
              </li>
            </ul>
          </section>
        </div>

        <div className="history-list">
          <h2>
            Unosi <span className="muted">· {monthName(month.month)}</span>
          </h2>
          {entries === null && !error && <p className="muted">Učitavam…</p>}
          {entries !== null && monthEntries.length === 0 && (
            <div className="card empty">
              <p className="muted">Nema unosa u ovom mjesecu.</p>
              {entries.length === 0 && (
                <Link to="/entries/new" className="btn btn-primary">
                  Dodaj prvi unos
                </Link>
              )}
            </div>
          )}
          {monthEntries.map((e) => (
            <EntryCard key={e.id} entry={e} onDelete={deleteEntry} />
          ))}
          {entries?.length === MAX_ENTRIES && (
            <p className="muted small">Prikazano je posljednjih {MAX_ENTRIES} unosa.</p>
          )}
        </div>
      </div>
    </div>
  );
}
