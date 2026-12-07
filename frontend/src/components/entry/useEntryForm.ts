import { useState } from "react";
import { formValuesToPayload, type EntryFormValues, type EntryPayload } from "../../lib/entries";
import { hasErrors, validateEntry, type EntryErrors } from "../../lib/entryValidation";

/** Form state shared by "Nova glavobolja" and "Izmjena unosa"; validation is the same as before. */
export function useEntryForm(initial: EntryFormValues) {
  const [values, setValues] = useState<EntryFormValues>(initial);
  const [errors, setErrors] = useState<EntryErrors>({});

  const set = <K extends keyof EntryFormValues>(key: K, value: EntryFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  /**
   * Returns the payload to save, or null (errors are then shown next to the fields).
   * overrides: values decided at submit time (e.g. "Sad" = the moment of saving).
   */
  function validate(overrides: Partial<EntryFormValues> = {}): EntryPayload | null {
    const current = { ...values, ...overrides };
    // datetime-local has no offset; new Date() reads it in the browser's local zone.
    const start = current.startedAt ? new Date(current.startedAt) : null;
    const found = validateEntry(
      {
        startedAt: start,
        ongoing: current.ongoing,
        durationMinutes: current.duration,
        intensity: current.intensity,
        symptoms: current.symptoms,
        triggers: current.triggers,
      },
      new Date(),
    );
    setErrors(found);
    if (hasErrors(found) || !start) return null;
    return formValuesToPayload(current, start);
  }

  return { values, set, setValues, errors, validate };
}
