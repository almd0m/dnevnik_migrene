import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthProvider";

function Loading() {
  return <p className="center muted">Učitavam…</p>;
}

/** Only for logged-out users (login, register). */
export function PublicOnly() {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  return session ? <Navigate to="/" replace /> : <Outlet />;
}

export function RequireSession() {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  return session ? <Outlet /> : <Navigate to="/login" replace />;
}

/** Requires a profile row; a user without one is sent to location setup. */
export function RequireProfile() {
  const { profile, profileError, refreshProfile } = useAuth();
  if (profileError) {
    return (
      <div className="card">
        <p className="error">Profil nije učitan: {profileError}</p>
        <button onClick={() => void refreshProfile()}>Pokušaj ponovo</button>
      </div>
    );
  }
  return profile ? <Outlet /> : <Navigate to="/setup-location" replace />;
}
