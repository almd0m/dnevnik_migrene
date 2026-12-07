// Pain intensity 0-10: label and colour tone (CSS: .tone-calm / .tone-warn / .tone-pain).
export type IntensityTone = "calm" | "warn" | "pain";

export function intensityTone(level: number): IntensityTone {
  if (level <= 3) return "calm";
  if (level <= 6) return "warn";
  return "pain";
}

export function intensityLabel(level: number): string {
  if (level <= 0) return "Bez bola";
  if (level <= 3) return "Blago";
  if (level <= 6) return "Umjereno";
  if (level <= 8) return "Jako";
  return "Nepodnošljivo";
}

export const clampIntensity = (level: number) => Math.min(10, Math.max(0, Math.round(level)));
