import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AuthShell, StepBar } from "../components/AuthShell";
import { Icon } from "../components/Icon";
import { supabase } from "../lib/supabase";

const MIN_PASSWORD = 8;

export function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        // read again on the location step, where the profile row is created
        data: { display_name: name.trim() || null },
      },
    });
    setBusy(false);
    if (error) {
      setError(error.message);
    } else if (!data.session) {
      // Email confirmation is enabled: no session until the link is clicked.
      setCheckEmail(true);
    }
  }

  const shell = (children: ReactNode) => (
    <AuthShell
      quote="Dva minuta danas, mirnija sedmica kasnije."
      text="Što više dana upišeš, procjena rizika bolje poznaje baš tvoju glavu."
    >
      {children}
    </AuthShell>
  );

  if (checkEmail) {
    return shell(
      <>
        <StepBar step={1} total={2} />
        <h1 className="auth-title">Provjeri email</h1>
        <p className="auth-sub">
          Poslali smo link za potvrdu na <strong>{email}</strong>. Otvori ga, pa se prijavi i izaberi lokaciju.
        </p>
        <div className="auth-spacer" />
        <Link to="/login" className="btn btn-primary btn-lg">
          Na prijavu
        </Link>
      </>,
    );
  }

  return shell(
    <>
      <div className="auth-topbar">
        <Link to="/welcome" className="back-button m-only" aria-label="Nazad">
          <Icon name="back" />
        </Link>
        <StepBar step={1} total={2} />
      </div>
      <div className="a-rise">
        <h1 className="auth-title">Napravi svoj dnevnik</h1>
        <p className="auth-sub">Treba nam samo ime, email i lozinka. Lokaciju biraš u sljedećem koraku.</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          Ime
          <input
            autoComplete="given-name"
            placeholder="Kako da te zovemo?"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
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
            autoComplete="new-password"
            placeholder={`Najmanje ${MIN_PASSWORD} znakova`}
            required
            minLength={MIN_PASSWORD}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <div className="privacy-note">
          <Icon name="lock" size={22} strokeWidth={1.8} />
          <p>Tvoje glavobolje vidiš samo ti. Vremenski podaci su javni, dnevnik nije.</p>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="auth-spacer" />
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? "Pravim nalog…" : "Nastavi"}
        </button>
      </form>
      <p className="auth-switch">
        Već imaš nalog? <Link to="/login">Prijavi se</Link>
      </p>
    </>,
  );
}
