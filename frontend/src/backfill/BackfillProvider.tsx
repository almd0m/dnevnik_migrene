import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";

type BackfillStatus =
  | { state: "idle" }
  | { state: "running" }
  | { state: "done"; rows: number }
  | { state: "warning"; message: string };

type BackfillContextValue = {
  status: BackfillStatus;
  start: () => void;
  dismiss: () => void;
};

const BackfillContext = createContext<BackfillContextValue | null>(null);

type BackfillResponse = {
  rows_upserted: number;
  errors: { message: string }[];
};

// Runs in the background after the profile is saved; the user is never blocked
// and a failure is only a warning, because the profile itself is already stored.
export function BackfillProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<BackfillStatus>({ state: "idle" });

  const start = useCallback(() => {
    setStatus({ state: "running" });
    supabase.functions
      .invoke<BackfillResponse>("fetch-weather", { body: { mode: "backfill" } })
      .then(({ data, error }) => {
        if (error || !data) {
          setStatus({ state: "warning", message: error?.message ?? "prazan odgovor" });
        } else if (data.errors.length > 0) {
          setStatus({ state: "warning", message: data.errors[0].message });
        } else {
          setStatus({ state: "done", rows: data.rows_upserted });
        }
      })
      .catch((e: unknown) => setStatus({ state: "warning", message: String(e) }));
  }, []);

  const dismiss = useCallback(() => setStatus({ state: "idle" }), []);

  return (
    <BackfillContext.Provider value={{ status, start, dismiss }}>
      {children}
    </BackfillContext.Provider>
  );
}

export function useBackfill(): BackfillContextValue {
  const ctx = useContext(BackfillContext);
  if (!ctx) throw new Error("useBackfill must be used inside BackfillProvider");
  return ctx;
}
