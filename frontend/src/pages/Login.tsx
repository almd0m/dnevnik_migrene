import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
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
        error.message === "Invalid login credentials" ? "Pogrešan email ili lozinka." : error.message,
      );
    }
    // On success the auth listener updates the session and PublicOnly redirects to "/".
    setBusy(false);
  }

  return (
    <main className="container narrow">
      <h1>Prijava</h1>
      <form className="card stack" onSubmit={handleSubmit}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Lozinka
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={busy}>
          {busy ? "Prijavljujem…" : "Prijavi se"}
        </button>
      </form>
      <p className="center">
        Nemaš nalog? <Link to="/register">Registruj se</Link>
      </p>
    </main>
  );
}
