import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "../auth/AuthProvider";
import type { RiskRow } from "../lib/risk";
import { supabase } from "../lib/supabase";

type RiskState = {
  rows: RiskRow[] | null; // null = loading
  error: string | null;
  reload: () => void;
};

const RiskContext = createContext<RiskState | null>(null);

// get_risk() is shown on the Danas page and in the desktop sidebar; one call serves both.
export function RiskProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const userId = profile?.id ?? null;
  const [state, setState] = useState<{ forUser: string | null; rows: RiskRow[] | null; error: string | null }>({
    forUser: null,
    rows: null,
    error: null,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .rpc("get_risk")
      .then(({ data, error }) => {
        if (cancelled) return;
        setState({ forUser: userId, rows: error ? null : ((data ?? []) as RiskRow[]), error: error?.message ?? null });
      })
      .then(undefined, (e: unknown) => {
        if (!cancelled) setState({ forUser: userId, rows: null, error: String(e) });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.forUser === userId ? state : { rows: null, error: null };

  return (
    <RiskContext.Provider value={{ rows: current.rows, error: current.error, reload }}>
      {children}
    </RiskContext.Provider>
  );
}

export function useRisk(): RiskState {
  const ctx = useContext(RiskContext);
  if (!ctx) throw new Error("useRisk must be used inside RiskProvider");
  return ctx;
}
