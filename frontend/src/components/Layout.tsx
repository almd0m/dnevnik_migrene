import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { useBackfill } from "../backfill/BackfillProvider";

function BackfillBanner() {
  const { status, dismiss } = useBackfill();
  if (status.state === "idle") return null;

  if (status.state === "running") {
    return <div className="banner info">Učitavam istoriju vremena…</div>;
  }
  return (
    <div className={`banner ${status.state === "done" ? "success" : "warning"}`}>
      <span>
        {status.state === "done"
          ? `Istorija vremena učitana (${status.rows} sati).`
          : `Profil je sačuvan, ali istorija vremena nije učitana: ${status.message}`}
      </span>
      <button className="link" onClick={dismiss} aria-label="Zatvori">
        ×
      </button>
    </div>
  );
}

export function Layout() {
  const { profile, signOut } = useAuth();

  return (
    <>
      <header className="topbar">
        <span className="brand">Dnevnik migrene</span>
        <nav>
          {profile && (
            <>
              <NavLink to="/" end>
                Početna
              </NavLink>
              <NavLink to="/entries/new">Nova glavobolja</NavLink>
              <NavLink to="/entries" end>
                Istorija
              </NavLink>
              <NavLink to="/settings">Podešavanja</NavLink>
            </>
          )}
          <button className="link" onClick={() => void signOut()}>
            Odjava
          </button>
        </nav>
      </header>
      <BackfillBanner />
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
