import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { ChipGroup } from "../components/ChipGroup";
import { DayWeatherCard } from "../components/entry/DayWeatherCard";
import { IntensityPicker } from "../components/entry/IntensityPicker";
import { MedicationPicker } from "../components/entry/MedicationPicker";
import { useEntryForm } from "../components/entry/useEntryForm";
import { Icon } from "../components/Icon";
import { podgoricaDay, toDateTimeLocalValue } from "../lib/date";
import { ENTRY_COLUMNS, entryToFormValues, optionLabel, type HeadacheEntry } from "../lib/entries";
import { formatDayHuman, formatTime } from "../lib/format";
import { AUTO_TRIGGERS, SYMPTOMS, TRIGGERS } from "../lib/options";
import { supabase } from "../lib/supabase";
import { useRisk } from "../risk/RiskProvider";

function EditForm({ entry }: { entry: HeadacheEntry }) {
  const { session } = useAuth();
  const { reload: reloadRisk } = useRisk();
  const navigate = useNavigate();
  const { values, set, errors, validate } = useEntryForm(entryToFormValues(entry));
  const [openedAt] = useState(() => toDateTimeLocalValue(new Date()));
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const day = podgoricaDay(new Date(entry.started_at));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload = validate();
    if (!payload) return;
    setSaving(true);
    setSubmitError(null);
    // The DB trigger moves the day mark in daily_checkins if started_at changes.
    const { data, error } = await supabase.from("headache_entries").update(payload).eq("id", entry.id).select("id");
    setSaving(false);
    if (error || !data?.length) {
      setSubmitError(`Čuvanje nije uspjelo: ${error?.message ?? "unos nije pronađen"}`);
      return;
    }
    reloadRisk();
    navigate("/entries");
  }

  async function handleDelete() {
    setDeleting(true);
    const { data, error } = await supabase.from("headache_entries").delete().eq("id", entry.id).select("id");
    setDeleting(false);
    if (error || !data?.length) {
      setSubmitError(`Brisanje nije uspjelo: ${error?.message ?? "unos nije pronađen"}`);
      setConfirming(false);
      return;
    }
    reloadRisk();
    navigate("/entries");
  }

  const triggerOptions = TRIGGERS.filter((o) => !AUTO_TRIGGERS.has(o.code) || values.triggers.includes(o.code));
  const selectedTags = [
    ...values.symptoms.map((c) => optionLabel(SYMPTOMS, c)),
    ...values.triggers.map((c) => optionLabel(TRIGGERS, c)),
  ];

  const saveLabel = saving ? "Čuvam…" : "Sačuvaj izmjene";

  return (
    <form className="entry-page edit-page" onSubmit={handleSubmit} noValidate>
      <header className="entry-head">
        <Link to="/entries" className="back-button" aria-label="Nazad na istoriju">
          <Icon name="back" />
        </Link>
        <div className="entry-head-title">
          <h1>Izmjena unosa</h1>
          <div className="entry-head-sub">
            {formatDayHuman(day)}
            <span className="d-only"> · {formatTime(entry.started_at)}</span>
          </div>
        </div>
        <div className="entry-head-actions d-only">
          <button type="button" className="btn btn-danger-outline" onClick={() => setConfirming(true)}>
            Obriši unos
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saveLabel}
          </button>
        </div>
      </header>

      {confirming && (
        <div className="confirm-row" role="alert">
          <span>Obrisati ovaj unos?</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirming(false)} disabled={deleting}>
            Ne
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleDelete()} disabled={deleting}>
            {deleting ? "Brišem…" : "Obriši"}
          </button>
        </div>
      )}
      {submitError && (
        <p className="error" role="alert">
          {submitError}
        </p>
      )}

      <div className="entry-columns edit-columns">
        <DayWeatherCard userId={session!.user.id} day={day} />

        <div className="entry-col edit-fields">
          <div className="field-row">
            <label className="field">
              Početak
              <input
                type="datetime-local"
                value={values.startedAt}
                max={openedAt}
                onChange={(e) => set("startedAt", e.target.value)}
              />
              {errors.startedAt && <span className="error">{errors.startedAt}</span>}
            </label>
            <div className="field">
              <label htmlFor="duration">Trajanje (minuta)</label>
              <div className="duration-row">
                <input
                  id="duration"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={values.duration}
                  disabled={values.ongoing}
                  placeholder={values.ongoing ? "još traje" : ""}
                  onChange={(e) => set("duration", e.target.value)}
                />
                <button
                  type="button"
                  className="chip"
                  aria-pressed={values.ongoing}
                  onClick={() => set("ongoing", !values.ongoing)}
                >
                  Još traje
                </button>
              </div>
              {errors.durationMinutes && <span className="error">{errors.durationMinutes}</span>}
            </div>
          </div>

          <IntensityPicker variant="compact" value={values.intensity} onChange={(v) => set("intensity", v)} error={errors.intensity} />

          <div className="field-group">
            <span className="field-label">Simptomi i okidači</span>
            {!showAll ? (
              <div className="chips">
                {selectedTags.map((t) => (
                  <span key={t} className="chip chip-static is-on">
                    {t}
                  </span>
                ))}
                <button type="button" className="chip chip-add" onClick={() => setShowAll(true)}>
                  {selectedTags.length ? "+ Dodaj / ukloni" : "+ Dodaj"}
                </button>
              </div>
            ) : (
              <div className="stack-sm">
                <ChipGroup
                  legend="Simptomi"
                  options={SYMPTOMS}
                  selected={values.symptoms}
                  onChange={(next) => set("symptoms", next)}
                  error={errors.symptoms}
                />
                <ChipGroup
                  legend="Okidači"
                  options={triggerOptions}
                  selected={values.triggers}
                  onChange={(next) => set("triggers", next)}
                  error={errors.triggers}
                />
              </div>
            )}
          </div>

          <MedicationPicker initial={values.medication} onChange={(text) => set("medication", text)} />

          <label className="field">
            Napomena
            <textarea rows={3} value={values.note} onChange={(e) => set("note", e.target.value)} />
          </label>

          <div className="edit-footer m-only">
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={saving}>
              {saveLabel}
            </button>
            <button type="button" className="btn-text-danger" onClick={() => setConfirming(true)}>
              Obriši unos
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

// undefined = loading, null = not found (or not the user's entry: RLS hides it)
export function EditEntry() {
  const { id } = useParams<{ id: string }>();
  const [entry, setEntry] = useState<HeadacheEntry | null | undefined>(undefined);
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
        else setEntry(data);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) return <p className="error">Unos nije učitan: {error}</p>;
  if (entry === undefined) return <p className="muted">Učitavam…</p>;
  if (entry === null) {
    return (
      <section className="card stack">
        <p>Unos ne postoji ili je obrisan.</p>
        <Link to="/entries">← Nazad na istoriju</Link>
      </section>
    );
  }
  return <EditForm key={entry.id} entry={entry} />;
}
