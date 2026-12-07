import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { intensityColor } from "../lib/chartData";
import { formatDateTime, formatDuration } from "../lib/date";
import { ENTRY_COLUMNS, optionLabel, type HeadacheEntry } from "../lib/entries";
import { SYMPTOMS, TRIGGERS } from "../lib/options";
import { supabase } from "../lib/supabase";

const MAX_ENTRIES = 500;

function EntryItem({
  entry,
  onDelete,
}: {
  entry: HeadacheEntry;
  onDelete: (id: string) => Promise<string | null>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    setDeleting(true);
    const err = await onDelete(entry.id);
    // On success the item is removed from the list and unmounts.
    if (err) {
      setError(`Brisanje nije uspjelo: ${err}`);
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <li className="card history-item">
      <div className="history-head">
        <strong>{formatDateTime(entry.started_at)}</strong>
        <span
          className="intensity-badge"
          style={{ background: intensityColor(entry.intensity), color: entry.intensity <= 3 ? "#5c0f0f" : "#fff" }}
          title="Intenzitet"
        >
          {entry.intensity}/10
        </span>
      </div>
      <div className="history-meta">
        <span>Trajanje: {formatDuration(entry.duration_minutes)}</span>
        {entry.medication && <span>Lijek: {entry.medication}</span>}
      </div>
      {(entry.symptoms.length > 0 || entry.triggers.length > 0) && (
        <div className="tags">
          {entry.symptoms.map((c) => (
            <span key={`s-${c}`} className="tag">
              {optionLabel(SYMPTOMS, c)}
            </span>
          ))}
          {entry.triggers.map((c) => (
            <span key={`t-${c}`} className="tag trigger">
              {optionLabel(TRIGGERS, c)}
            </span>
          ))}
        </div>
      )}
      {entry.note && <p className="small">{entry.note}</p>}
      {error && <p className="error">{error}</p>}

      <div className="history-actions">
        {confirming ? (
          <>
            <span className="small">Obrisati ovaj unos?</span>
            <button className="danger" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? "Brišem…" : "Da, obriši"}
            </button>
            <button className="secondary" onClick={() => setConfirming(false)} disabled={deleting}>
              Ne
            </button>
          </>
        ) : (
          <>
            <Link className="button secondary" to={`/entries/${entry.id}/edit`}>
              Izmijeni
            </Link>
            <button className="danger secondary" onClick={() => setConfirming(true)}>
              Obriši
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export function EntryHistory() {
  const { session } = useAuth();
  const userId = session!.user.id;
  const [entries, setEntries] = useState<HeadacheEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("headache_entries")
      .select(ENTRY_COLUMNS)
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(MAX_ENTRIES)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError(error.message);
        else setEntries(data ?? []);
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
    setEntries((list) => list?.filter((e) => e.id !== id) ?? null);
    return null;
  }

  return (
    <>
      <h1>Istorija unosa</h1>
      {error && <p className="error">Unosi nisu učitani: {error}</p>}
      {!error && entries === null && <p className="muted">Učitavam…</p>}
      {entries?.length === 0 && (
        <section className="card stack">
          <p className="muted">Još nema unosa glavobolje.</p>
          <Link className="button" to="/entries/new">
            Dodaj prvi unos
          </Link>
        </section>
      )}
      {entries && entries.length > 0 && (
        <>
          <p className="muted small">
            Ukupno unosa: {entries.length}
            {entries.length === MAX_ENTRIES && ` (prikazano posljednjih ${MAX_ENTRIES})`}
          </p>
          <ul className="history">
            {entries.map((e) => (
              <EntryItem key={e.id} entry={e} onDelete={deleteEntry} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
