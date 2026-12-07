import { SYMPTOMS, TRIGGERS } from "./options";

// Mirrors the headache_entries constraints:
// intensity smallint 0..10, duration_minutes integer > 0 or NULL (ongoing).

export type EntryInput = {
  startedAt: Date | null;
  ongoing: boolean;
  durationMinutes: string;
  intensity: number;
  symptoms: string[];
  triggers: string[];
};

export type EntryErrors = Partial<
  Record<"startedAt" | "durationMinutes" | "intensity" | "symptoms" | "triggers", string>
>;

/** Allowed clock skew when checking that the start is not in the future. */
export const FUTURE_TOLERANCE_MS = 60_000;

const symptomCodes = new Set(SYMPTOMS.map((o) => o.code));
const triggerCodes = new Set(TRIGGERS.map((o) => o.code));

export function validateEntry(input: EntryInput, now: Date): EntryErrors {
  const errors: EntryErrors = {};

  if (!input.startedAt || Number.isNaN(input.startedAt.getTime())) {
    errors.startedAt = "Unesi ispravan datum i vrijeme početka.";
  } else if (input.startedAt.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) {
    errors.startedAt = "Početak ne može biti u budućnosti.";
  }

  if (!Number.isInteger(input.intensity) || input.intensity < 0 || input.intensity > 10) {
    errors.intensity = "Intenzitet mora biti cio broj od 0 do 10.";
  }

  if (!input.ongoing) {
    const raw = input.durationMinutes.trim();
    const value = Number(raw);
    if (raw === "") {
      errors.durationMinutes = "Unesi trajanje ili označi „Još traje“.";
    } else if (!Number.isInteger(value) || value <= 0) {
      errors.durationMinutes = "Trajanje mora biti cio broj minuta veći od 0.";
    }
  }

  if (input.symptoms.some((c) => !symptomCodes.has(c))) {
    errors.symptoms = "Nepoznat simptom.";
  }
  if (input.triggers.some((c) => !triggerCodes.has(c))) {
    errors.triggers = "Nepoznat okidač.";
  }

  return errors;
}

export const hasErrors = (errors: EntryErrors) => Object.keys(errors).length > 0;
