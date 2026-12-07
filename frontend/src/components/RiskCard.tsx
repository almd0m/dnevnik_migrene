import { useEffect, useState } from "react";
import { formatProbability, riskClass, riskLabel, type RiskRow } from "../lib/risk";
import { todayPodgorica } from "../lib/date";
import { supabase } from "../lib/supabase";

// Loads independently of the rest of Home: an error here stays inside this card.
export function RiskCard() {
  const [rows, setRows] = useState<RiskRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .rpc("get_risk")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError(error.message);
        else setRows((data ?? []) as RiskRow[]);
      })
      .then(undefined, (e: unknown) => {
        if (!cancelled) setError(String(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const today = todayPodgorica();

  return (
    <section className="card">
      <h2>Rizik od migrene</h2>
      {error && <p className="error">Procjena nije učitana: {error}</p>}
      {!error && rows === null && <p className="muted">Učitavam…</p>}
      {rows?.map((r) => {
        const percent = formatProbability(r.probability);
        return (
          <div key={r.day} className={`risk risk-${riskClass(r.level)}`}>
            <div className="risk-head">
              <span className="risk-day">{r.day === today ? "Danas" : "Sjutra"}</span>
              <span className="risk-level">
                {riskLabel(r.level)}
                {percent && ` · ${percent}`}
              </span>
            </div>
            <p className="risk-text">{r.explanation}</p>
            <span className="risk-tag">{r.personalized ? "Lična procjena" : "Opšta procjena"}</span>
          </div>
        );
      })}
    </section>
  );
}
