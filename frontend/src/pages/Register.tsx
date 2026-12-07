import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

const MIN_PASSWORD = 6; // Supabase Auth default minimum

export function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) {
      setError(`Lozinka mora imati najmanje ${MIN_PASSWORD} znakova.`);
      return;
    }
    if (password !== confirm) {
      setError("Lozinke se ne poklapaju.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) {
      setError(error.message);
    } else if (!data.session) {
      // Email confirmation is enabled: no session until the link is clicked.
      setCheckEmail(true);
    }
  }

  if (checkEmail) {
    return (
      <main className="container narrow">
        <h1>Provjeri email</h1>
        <p className="card">
          Poslali smo link za potvrdu na <strong>{email}</strong>. Nakon potvrde se{" "}
          <Link to="/login">prijavi</Link>.
        </p>
      </main>
    );
  }

  return (
    <main className="container narrow">
      <h1>Registracija</h1>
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
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label>
          Ponovi lozinku
          <input
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={busy}>
          {busy ? "Registrujem…" : "Napravi nalog"}
        </button>
      </form>
      <p className="center">
        Već imaš nalog? <Link to="/login">Prijavi se</Link>
      </p>
    </main>
  );
}
