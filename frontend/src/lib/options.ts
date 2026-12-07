export type Option = { code: string; label: string };

// Order = order of the chips in the form. Codes are what the database stores.
export const SYMPTOMS: Option[] = [
  { code: "throbbing", label: "Pulsirajući bol" },
  { code: "one_sided", label: "Jednostrani bol" },
  { code: "photophobia", label: "Osjetljivost na svjetlost" },
  { code: "phonophobia", label: "Osjetljivost na zvuk" },
  { code: "nausea", label: "Mučnina" },
  { code: "vomiting", label: "Povraćanje" },
  { code: "aura", label: "Aura" },
  { code: "dizziness", label: "Vrtoglavica" },
  { code: "neck_pain", label: "Bol u vratu" },
];

export const TRIGGERS: Option[] = [
  { code: "stress", label: "Stres" },
  { code: "poor_sleep", label: "Loš san" },
  { code: "skipped_meal", label: "Preskočen obrok" },
  { code: "dehydration", label: "Malo vode" },
  { code: "caffeine", label: "Kofein" },
  { code: "alcohol", label: "Alkohol" },
  { code: "screen_time", label: "Dugo pred ekranom" },
  { code: "physical_effort", label: "Fizički napor" },
  { code: "menstruation", label: "Menstruacija" },
  { code: "strong_smell", label: "Jak miris" },
  { code: "weather_change", label: "Promjena vremena" },
];

/**
 * Weather is recorded automatically, so the form does not offer it as a trigger
 * ("Vrijeme bilježimo sami") — unless an older entry already has it selected.
 */
export const AUTO_TRIGGERS = new Set(["weather_change"]);
