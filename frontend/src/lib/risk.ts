// Shape of one row returned by the get_risk() RPC.
export type RiskLevel = "low" | "medium" | "high";

export type RiskRow = {
  day: string;
  level: RiskLevel | null;
  probability: number | null;
  factor: string | null;
  category: string | null;
  explanation: string;
  personalized: boolean;
  known_days: number;
};

const LABELS: Record<RiskLevel, string> = {
  low: "Nizak",
  medium: "Umjeren",
  high: "Visok",
};

export function riskLabel(level: RiskLevel | null): string {
  return level ? LABELS[level] : "Nepoznat";
}

/** CSS modifier class for the level colour. */
export function riskClass(level: RiskLevel | null): string {
  return level ?? "none";
}

/** 0.6667 -> "67 %"; null (general estimate) -> null, so no percentage is shown. */
export function formatProbability(p: number | string | null): string | null {
  if (p === null) return null;
  const value = typeof p === "string" ? Number(p) : p;
  if (!Number.isFinite(value)) return null;
  return `${Math.round(value * 100)} %`;
}
