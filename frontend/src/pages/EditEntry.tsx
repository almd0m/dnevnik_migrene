import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EntryForm } from "../components/EntryForm";
import {
  ENTRY_COLUMNS,
  entryToFormValues,
  type EntryFormValues,
  type EntryPayload,
} from "../lib/entries";
import { supabase } from "../lib/supabase";

// undefined = loading, null = not found (or not the user's entry: RLS hides it)
type LoadState = EntryFormValues | null | undefined;

export function EditEntry() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [initial, setInitial] = useState<LoadState>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("headache_entries")
      .select(ENTRY_COLUMNS)
      .eq("id", id!)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError(error.message);
        else setInitial(data ? entryToFormValues(data) : null);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function save(payload: EntryPayload): Promise<string | null> {
    // The DB trigger moves the day mark in daily_checkins if started_at changes.
    const { data, error } = await supabase
      .from("headache_entries")
      .update(payload)
      .eq("id", id!)
      .select("id");
    if (error) return error.message;
    if (!data || data.length === 0) return "unos nije pronađen";
    navigate("/entries");
    return null;
  }

  return (
    <>
      <h1>Izmjena unosa</h1>
      {error && <p className="error">Unos nije učitan: {error}</p>}
      {!error && initial === undefined && <p className="muted">Učitavam…</p>}
      {initial === null && (
        <section className="card stack">
          <p>Unos ne postoji ili je obrisan.</p>
          <Link to="/entries">← Nazad na istoriju</Link>
        </section>
      )}
      {initial && (
        <EntryForm
          initial={initial}
          submitLabel="Sačuvaj izmjene"
          onSubmit={save}
          onCancel={() => navigate("/entries")}
        />
      )}
    </>
  );
}
