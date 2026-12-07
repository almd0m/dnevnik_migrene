import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { ChipGroup } from "../components/ChipGroup";
import { toDateTimeLocalValue } from "../lib/date";
import { hasErrors, validateEntry, type EntryErrors } from "../lib/entryValidation";
import { SYMPTOMS, TRIGGERS } from "../lib/options";
import { supabase } from "../lib/supabase";

export function NewEntry() {
  const { session } = useAuth();
  const navigate = useNavigate();

  const [openedAt] = useState(() => toDateTimeLocalValue(new Date()));
  const [startedAt, setStartedAt] = useState(openedAt);
  const [ongoing, setOngoing] = useState(false);
  const [duration, setDuration] = useState("");
  const [intensity, setIntensity] = useState(5);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [triggers, setTriggers] = useState<string[]>([]);
  const [medication, setMedication] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<EntryErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // datetime-local has no offset; new Date() reads it in the browser's local zone.
    const start = startedAt ? new Date(startedAt) : null;
    const found = validateEntry(
      { startedAt: start, ongoing, durationMinutes: duration, intensity, symptoms, triggers },
      new Date(),
    );
    setErrors(found);
    if (hasErrors(found) || !start) return;

    setSaving(true);
    setSubmitError(null);
    // Only headache_entries is written; the DB trigger marks the day in daily_checkins.
    const { error } = await supabase.from("headache_entries").insert({
      user_id: session!.user.id,
      started_at: start.toISOString(),
      duration_minutes: ongoing ? null : Number(duration),
      intensity,
      symptoms,
      triggers,
      medication: medication.trim() || null,
      note: note.trim() || null,
    });
    setSaving(false);
    if (error) {
      setSubmitError(`Čuvanje nije uspjelo: ${error.message}`);
      return;
    }
    navigate("/");
  }

  return (
    <>
      <h1>Nova glavobolja</h1>
      <form className="card stack" onSubmit={handleSubmit} noValidate>
        <label>
          Početak
          <input
            type="datetime-local"
            value={startedAt}
            max={openedAt}
            onChange={(e) => setStartedAt(e.target.value)}
          />
        </label>
        {errors.startedAt && <p className="error">{errors.startedAt}</p>}

        <div className="row">
          <label className="grow">
            Trajanje (minuta)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={duration}
              disabled={ongoing}
              onChange={(e) => setDuration(e.target.value)}
            />
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} />
            Još traje
          </label>
        </div>
        {errors.durationMinutes && <p className="error">{errors.durationMinutes}</p>}

        <label>
          Intenzitet: <strong className="intensity-value">{intensity}</strong> / 10
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={intensity}
            onChange={(e) => setIntensity(Number(e.target.value))}
          />
        </label>
        {errors.intensity && <p className="error">{errors.intensity}</p>}

        <ChipGroup
          legend="Simptomi"
          options={SYMPTOMS}
          selected={symptoms}
          onChange={setSymptoms}
          error={errors.symptoms}
        />
        <ChipGroup
          legend="Okidači"
          options={TRIGGERS}
          selected={triggers}
          onChange={setTriggers}
          error={errors.triggers}
        />

        <label>
          Lijek (opciono)
          <input value={medication} onChange={(e) => setMedication(e.target.value)} />
        </label>
        <label>
          Napomena (opciono)
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>

        {submitError && <p className="error">{submitError}</p>}
        <div className="actions">
          <button type="button" className="secondary" onClick={() => navigate("/")}>
            Odustani
          </button>
          <button type="submit" disabled={saving}>
            {saving ? "Čuvam…" : "Sačuvaj unos"}
          </button>
        </div>
      </form>
    </>
  );
}
