import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthProvider";

function Loading() {
  return (
    <p className="page-loading muted" role="status">
      Učitavam…
    </p>
  );
}

/** Only for logged-out users (welcome, login, register). */
export function PublicOnly() {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  return session ? <Navigate to="/" replace /> : <Outlet />;
}

/** Logged-out visitors land on the welcome screen. */
export function RequireSession() {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  return session ? <Outlet /> : <Navigate to="/welcome" replace />;
}

/** Requires a profile row; a user without one is sent to location setup. */
export function RequireProfile() {
  const { profile, profileError, refreshProfile } = useAuth();
  if (profileError) {
    return (
      <div className="page-loading">
        <div className="card stack">
          <p className="error">Profil nije učitan: {profileError}</p>
          <button type="button" className="btn btn-primary" onClick={() => void refreshProfile()}>
            Pokušaj ponovo
          </button>
        </div>
      </div>
    );
  }
  return profile ? <Outlet /> : <Navigate to="/setup-location" replace />;
}
