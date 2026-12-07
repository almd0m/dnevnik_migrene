// The medication column is free text; the form offers common medicines as chips.
// Picked chips and the free "Drugo" text are joined with ", ".

export const COMMON_MEDICATIONS = ["Ibuprofen", "Paracetamol", "Kafetin"];
export const NO_MEDICATION = "bez lijeka";

export type MedicationChoice = {
  picked: string[]; // subset of COMMON_MEDICATIONS
  other: string; // anything else, free text
  none: boolean; // "Ništa": took nothing
};

export function parseMedication(text: string | null | undefined): MedicationChoice {
  const value = (text ?? "").trim();
  if (value.toLowerCase() === NO_MEDICATION) return { picked: [], other: "", none: true };
  const picked: string[] = [];
  const rest: string[] = [];
  for (const part of value.split(",").map((p) => p.trim()).filter(Boolean)) {
    const known = COMMON_MEDICATIONS.find((m) => m.toLowerCase() === part.toLowerCase());
    if (known && !picked.includes(known)) picked.push(known);
    else rest.push(part);
  }
  return { picked, other: rest.join(", "), none: false };
}

/** Text stored in headache_entries.medication; null when nothing was chosen. */
export function buildMedication(choice: MedicationChoice): string | null {
  if (choice.none) return NO_MEDICATION;
  const parts = COMMON_MEDICATIONS.filter((m) => choice.picked.includes(m));
  const other = choice.other.trim();
  if (other) parts.push(other);
  return parts.length > 0 ? parts.join(", ") : null;
}
