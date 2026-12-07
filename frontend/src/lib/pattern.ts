import type { ChartSummary } from "./chartData";
import { formatDecimal } from "./format";

/**
 * "Tvoj obrazac" text, built from the same numbers as the chart summary
 * (confirmed days of the last 30, split by pressure-drop days).
 */
export function patternText(s: ChartSummary): string {
  if (s.knownDays === 0) {
    return "Još nema potvrđenih dana u posljednjih 30. Kad upišeš nekoliko dana, ovdje vidiš da li ti pad pritiska donosi glavobolju.";
  }
  if (!s.hasWeather) {
    return `Glavobolja u ${s.headacheDays} od ${s.knownDays} potvrđenih dana. Za tvoju lokaciju još nema vremenskih podataka za poređenje.`;
  }
  if (s.dropKnown === 0) {
    return `U posljednjih 30 dana nije bilo potvrđenih dana sa padom pritiska od 3 hPa ili više. Glavobolja u ${s.headacheDays} od ${s.knownDays} potvrđenih dana.`;
  }

  const counts = `${s.dropHeadache} od ${s.dropKnown} dana, a inače ${s.otherHeadache} od ${s.otherKnown}`;
  if (s.otherKnown === 0) {
    return `Na dane sa padom pritiska glavobolja ti se javila ${s.dropHeadache} od ${s.dropKnown} puta. Ostalih potvrđenih dana još nema za poređenje.`;
  }

  const dropRate = s.dropHeadache / s.dropKnown;
  const otherRate = s.otherHeadache / s.otherKnown;
  if (otherRate === 0 && dropRate > 0) {
    return `Kad pritisak padne 3 hPa ili više, glavobolja ti dolazi, a inače ne: ${counts}.`;
  }
  const ratio = otherRate === 0 ? 1 : dropRate / otherRate;
  if (ratio >= 1.5) {
    return `Kad pritisak padne 3 hPa ili više, glavobolja ti dolazi ${formatRatio(ratio)} puta češće: ${counts}.`;
  }
  if (ratio <= 1 / 1.5) {
    return `Kod tebe se glavobolja na dane sa padom pritiska javlja rjeđe nego inače: ${counts}.`;
  }
  return `Za sada pad pritiska kod tebe nema jasan uticaj: ${counts}.`;
}

function formatRatio(r: number): string {
  const rounded = Math.round(r * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : formatDecimal(rounded);
}
