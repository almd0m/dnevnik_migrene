import { toDateTimeLocalValue } from "./date";

// One-tap choices of the "Nova glavobolja" form. They only fill the normal form
// values (datetime-local start, duration in minutes), which are validated as before.

export type StartChoice = "now" | "hour_ago" | "morning" | "custom";

export const START_CHOICES: { value: StartChoice; label: string }[] = [
  { value: "now", label: "Sad" },
  { value: "hour_ago", label: "Prije 1 h" },
  { value: "morning", label: "Jutros" },
  { value: "custom", label: "Drugo vrijeme" },
];

/** Start time for a choice; "Jutros" = 08:00 today (or now, if it is not 08:00 yet). */
export function startFor(choice: Exclude<StartChoice, "custom">, now: Date): string {
  if (choice === "now") return toDateTimeLocalValue(now);
  if (choice === "hour_ago") return toDateTimeLocalValue(new Date(now.getTime() - 3_600_000));
  const morning = new Date(now);
  morning.setHours(8, 0, 0, 0);
  return toDateTimeLocalValue(morning < now ? morning : now);
}

export type DurationChoice = "ongoing" | "lt1h" | "1to2h" | "2to4h" | "gt4h" | "exact";

// A range is stored as its middle (the column holds whole minutes);
// "Tačno…" lets the user type the exact number.
export const DURATION_CHOICES: { value: DurationChoice; label: string; minutes?: number }[] = [
  { value: "ongoing", label: "Još traje" },
  { value: "lt1h", label: "Do 1 h", minutes: 30 },
  { value: "1to2h", label: "1–2 h", minutes: 90 },
  { value: "2to4h", label: "2–4 h", minutes: 180 },
  { value: "gt4h", label: "Više od 4 h", minutes: 300 },
  { value: "exact", label: "Tačno…" },
];

/** Form values (ongoing flag + duration text) for a duration choice. */
export function durationValues(choice: DurationChoice, current: string): { ongoing: boolean; duration: string } {
  if (choice === "ongoing") return { ongoing: true, duration: "" };
  if (choice === "exact") return { ongoing: false, duration: current };
  const minutes = DURATION_CHOICES.find((c) => c.value === choice)?.minutes;
  return { ongoing: false, duration: String(minutes) };
}
