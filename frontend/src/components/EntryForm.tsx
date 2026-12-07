import { useState, type FormEvent } from "react";
import { toDateTimeLocalValue } from "../lib/date";
import { formValuesToPayload, type EntryFormValues, type EntryPayload } from "../lib/entries";
import { hasErrors, validateEntry, type EntryErrors } from "../lib/entryValidation";
import { SYMPTOMS, TRIGGERS } from "../lib/options";
import { ChipGroup } from "./ChipGroup";

type Props = {
  initial: EntryFormValues;
  submitLabel: string;
  /** Returns an error message, or null on success. */
  onSubmit: (payload: EntryPayload) => Promise<string | null>;
  onCancel: () => void;
};

export function EntryForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [openedAt] = useState(() => toDateTimeLocalValue(new Date()));
  const [values, setValues] = useState<EntryFormValues>(initial);
  const [errors, setErrors] = useState<EntryErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof EntryFormValues>(key: K, value: EntryFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // datetime-local has no offset; new Date() reads it in the browser's local zone.
    const start = values.startedAt ? new Date(values.startedAt) : null;
    const found = validateEntry(
      {
        startedAt: start,
        ongoing: values.ongoing,
        durationMinutes: values.duration,
        intensity: values.intensity,
        symptoms: values.symptoms,
        triggers: values.triggers,
      },
      new Date(),
    );
    setErrors(found);
    if (hasErrors(found) || !start) return;

    setSaving(true);
    setSubmitError(null);
    const error = await onSubmit(formValuesToPayload(values, start));
    setSaving(false);
    if (error) setSubmitError(`Čuvanje nije uspjelo: ${error}`);
  }

  return (
    <form className="card stack" onSubmit={handleSubmit} noValidate>
      <label>
        Početak
        <input
          type="datetime-local"
          value={values.startedAt}
          max={openedAt}
          onChange={(e) => set("startedAt", e.target.value)}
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
            value={values.duration}
            disabled={values.ongoing}
            onChange={(e) => set("duration", e.target.value)}
          />
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={values.ongoing}
            onChange={(e) => set("ongoing", e.target.checked)}
          />
          Još traje
        </label>
      </div>
      {errors.durationMinutes && <p className="error">{errors.durationMinutes}</p>}

      <label>
        Intenzitet: <strong className="intensity-value">{values.intensity}</strong> / 10
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={values.intensity}
          onChange={(e) => set("intensity", Number(e.target.value))}
        />
      </label>
      {errors.intensity && <p className="error">{errors.intensity}</p>}

      <ChipGroup
        legend="Simptomi"
        options={SYMPTOMS}
        selected={values.symptoms}
        onChange={(next) => set("symptoms", next)}
        error={errors.symptoms}
      />
      <ChipGroup
        legend="Okidači"
        options={TRIGGERS}
        selected={values.triggers}
        onChange={(next) => set("triggers", next)}
        error={errors.triggers}
      />

      <label>
        Lijek (opciono)
        <input value={values.medication} onChange={(e) => set("medication", e.target.value)} />
      </label>
      <label>
        Napomena (opciono)
        <textarea rows={3} value={values.note} onChange={(e) => set("note", e.target.value)} />
      </label>

      {submitError && <p className="error">{submitError}</p>}
      <div className="actions">
        <button type="button" className="secondary" onClick={onCancel}>
          Odustani
        </button>
        <button type="submit" disabled={saving}>
          {saving ? "Čuvam…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
