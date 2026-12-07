import { toDateTimeLocalValue } from "./date";
import type { Option } from "./options";

export type HeadacheEntry = {
  id: string;
  started_at: string;
  duration_minutes: number | null;
  intensity: number;
  symptoms: string[];
  triggers: string[];
  medication: string | null;
  note: string | null;
};

export const ENTRY_COLUMNS =
  "id, started_at, duration_minutes, intensity, symptoms, triggers, medication, note";

/** What the entry form edits; startedAt is a datetime-local value (browser time). */
export type EntryFormValues = {
  startedAt: string;
  ongoing: boolean;
  duration: string;
  intensity: number;
  symptoms: string[];
  triggers: string[];
  medication: string;
  note: string;
};

/** Columns written to headache_entries (user_id is added by the caller on insert). */
export type EntryPayload = Omit<HeadacheEntry, "id">;

export function emptyFormValues(now: Date): EntryFormValues {
  return {
    startedAt: toDateTimeLocalValue(now),
    ongoing: false,
    duration: "",
    intensity: 5,
    symptoms: [],
    triggers: [],
    medication: "",
    note: "",
  };
}

export function entryToFormValues(entry: HeadacheEntry): EntryFormValues {
  return {
    startedAt: toDateTimeLocalValue(new Date(entry.started_at)),
    ongoing: entry.duration_minutes === null,
    duration: entry.duration_minutes === null ? "" : String(entry.duration_minutes),
    intensity: entry.intensity,
    symptoms: entry.symptoms ?? [],
    triggers: entry.triggers ?? [],
    medication: entry.medication ?? "",
    note: entry.note ?? "",
  };
}

/** Call only after validateEntry() found no errors. */
export function formValuesToPayload(values: EntryFormValues, start: Date): EntryPayload {
  return {
    started_at: start.toISOString(),
    duration_minutes: values.ongoing ? null : Number(values.duration.trim()),
    intensity: values.intensity,
    symptoms: values.symptoms,
    triggers: values.triggers,
    medication: values.medication.trim() || null,
    note: values.note.trim() || null,
  };
}

/** Label for a stored code; unknown codes (e.g. from older data) are shown as-is. */
export function optionLabel(options: Option[], code: string): string {
  return options.find((o) => o.code === code)?.label ?? code;
}
