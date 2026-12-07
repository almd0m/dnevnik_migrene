import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { Icon } from "../components/Icon";
import { Barometer, IsobarsBackdrop } from "../components/Illustrations";
import { supabase } from "../lib/supabase";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "Pogrešan email ili lozinka."
          : error.message === "Email not confirmed"
            ? "Email još nije potvrđen. Otvori link iz poruke koju smo poslali."
            : error.message,
      );
    }
    // On success the auth listener updates the session and PublicOnly redirects to "/".
    setBusy(false);
  }

  return (
    <AuthShell
      quote="Pritisak pada, a ti znaš na vrijeme."
      text="Kod mnogih glavobolja češće dolazi uz nagli pad pritiska. Aplikacija ti pokazuje da li to važi i za tebe."
    >
      <IsobarsBackdrop className="m-only" />
      <Link to="/welcome" className="back-button m-only" aria-label="Nazad">
        <Icon name="back" />
      </Link>
      <div className="auth-gauge">
        <Barometer />
      </div>
      <h1 className="auth-title center">Dobro je da si tu</h1>
      <p className="auth-sub center">Prijavi se da vidiš današnju procjenu.</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          Email
          <input
            type="email"
            autoComplete="email"
            placeholder="ime@primjer.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          Lozinka
          <input
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="auth-spacer" />
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? "Prijavljujem…" : "Prijavi se"}
        </button>
      </form>
      <p className="auth-switch">
        Nemaš nalog? <Link to="/register">Napravi ga za minut</Link>
      </p>
    </AuthShell>
  );
}
