import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { Icon } from "../components/Icon";
import { BreathCircle } from "../components/Illustrations";
import {
  cancelAttack,
  finishAttack,
  formatElapsed,
  resumeAttack,
  startAttack,
  type Attack,
  type AttackApi,
} from "../lib/darkMode";
import { formatTime } from "../lib/format";
import { supabase } from "../lib/supabase";
import { useRisk } from "../risk/RiskProvider";

function attackApi(userId: string): AttackApi {
  return {
    async create(row) {
      const { data, error } = await supabase
        .from("headache_entries")
        .insert({ ...row, user_id: userId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data;
    },
    async setDuration(id, minutes) {
      const { data, error } = await supabase
        .from("headache_entries")
        .update({ duration_minutes: minutes })
        .eq("id", id)
        .select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) throw new Error("unos nije pronađen");
    },
    async remove(id) {
      const { error } = await supabase.from("headache_entries").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    async durationOf(id) {
      const { data, error } = await supabase
        .from("headache_entries")
        .select("duration_minutes")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ? data.duration_minutes : undefined;
    },
  };
}

type Phase = "checking" | "idle" | "running" | "busy";

export function DarkMode() {
  const { session } = useAuth();
  const { reload: reloadRisk } = useRisk();
  const navigate = useNavigate();
  const api = useMemo(() => attackApi(session!.user.id), [session]);

  const [phase, setPhase] = useState<Phase>("checking");
  const [attack, setAttack] = useState<Attack | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  // Darkest background for the whole page, including the browser's overscroll.
  useEffect(() => {
    document.documentElement.classList.add("is-dark-mode");
    return () => document.documentElement.classList.remove("is-dark-mode");
  }, []);

  useEffect(() => {
    let cancelled = false;
    resumeAttack(api, localStorage)
      .then((a) => {
        if (cancelled) return;
        setAttack(a);
        setPhase(a ? "running" : "idle");
      })
      .catch(() => !cancelled && setPhase("idle"));
    return () => {
      cancelled = true;
    };
  }, [api]);

  useEffect(() => {
    if (phase !== "running") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  async function run(action: () => Promise<void>) {
    setError(null);
    setPhase("busy");
    try {
      await action();
    } catch (e) {
      setError(`Nije uspjelo: ${e instanceof Error ? e.message : String(e)}`);
      setPhase(attack ? "running" : "idle");
    }
  }

  const start = () =>
    run(async () => {
      const a = await startAttack(api, localStorage, new Date());
      setAttack(a);
      setNow(Date.now());
      setPhase("running");
      reloadRisk();
    });

  const finish = () =>
    run(async () => {
      if (!attack) return;
      await finishAttack(api, localStorage, attack, new Date());
      reloadRisk();
      navigate(`/entries/${attack.id}/edit`);
    });

  const cancel = () =>
    run(async () => {
      if (!attack) return;
      await cancelAttack(api, localStorage, attack);
      setAttack(null);
      setPhase("idle");
      reloadRisk();
    });

  const running = attack !== null && phase !== "idle";

  return (
    <div className="dark-mode">
      <div className="dark-top">
        <Link to="/" className="dark-exit">
          <Icon name="back" size={18} />
          <span>
            Izađi<span className="d-only"> iz mrak režima</span>
          </span>
        </Link>
        <span className="dark-label">MRAK REŽIM</span>
      </div>

      <BreathCircle
        top={running ? "Udahni polako" : "Diši sa krugom"}
        sub={running ? "4 s udah · 6 s izdah" : "krug se širi i skuplja"}
      />

      <div className="dark-body">
        {phase === "checking" ? (
          <p className="dark-text">…</p>
        ) : running && attack ? (
          <>
            <p className="dark-text" role="status">
              Zabilježeno u {formatTime(attack.startedAt)}.<br />
              Odmori se, aplikacija mjeri trajanje.
            </p>
            <div className="dark-timer" aria-label="Proteklo vrijeme">
              {formatElapsed(now - new Date(attack.startedAt).getTime())}
            </div>
            <div className="dark-spacer" />
            <button type="button" className="dark-button dark-button-md" onClick={() => void finish()} disabled={phase === "busy"}>
              Prošlo je, dodaj detalje
            </button>
            <button type="button" className="dark-link" onClick={() => void cancel()} disabled={phase === "busy"}>
              Poništi
            </button>
          </>
        ) : (
          <>
            <p className="dark-text">
              Ekran je zatamnjen. Jedan <span className="m-only">dodir</span>
              <span className="d-only">klik</span> bilježi glavobolju, detalje dodaš kad prođe.
            </p>
            <div className="dark-spacer" />
            <button type="button" className="dark-button" onClick={() => void start()} disabled={phase === "busy"}>
              Boli me
            </button>
          </>
        )}
        {error && (
          <p className="dark-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
