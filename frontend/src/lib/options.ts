export type Option = { code: string; label: string };

export const SYMPTOMS: Option[] = [
  { code: "aura", label: "Aura" },
  { code: "nausea", label: "Mučnina" },
  { code: "vomiting", label: "Povraćanje" },
  { code: "photophobia", label: "Osjetljivost na svjetlost" },
  { code: "phonophobia", label: "Osjetljivost na zvuk" },
  { code: "one_sided", label: "Jednostrani bol" },
  { code: "throbbing", label: "Pulsirajući bol" },
  { code: "dizziness", label: "Vrtoglavica" },
  { code: "neck_pain", label: "Bol u vratu" },
];

export const TRIGGERS: Option[] = [
  { code: "stress", label: "Stres" },
  { code: "poor_sleep", label: "Loš san" },
  { code: "skipped_meal", label: "Preskočen obrok" },
  { code: "dehydration", label: "Malo vode" },
  { code: "alcohol", label: "Alkohol" },
  { code: "caffeine", label: "Kofein" },
  { code: "screen_time", label: "Dugo pred ekranom" },
  { code: "menstruation", label: "Menstruacija" },
  { code: "weather_change", label: "Promjena vremena" },
  { code: "strong_smell", label: "Jak miris" },
  { code: "physical_effort", label: "Fizički napor" },
];
