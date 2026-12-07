import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { LocationForm } from "../components/LocationForm";

export function SetupLocation() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  // Location is changed in /settings once a profile exists.
  if (profile) return <Navigate to="/" replace />;

  return (
    <>
      <h1>Tvoja lokacija</h1>
      <p className="muted">
        Vremenske podatke (pritisak, temperatura, vlažnost) povlačimo za ovu lokaciju.
      </p>
      <LocationForm submitLabel="Sačuvaj i nastavi" onSaved={() => navigate("/", { replace: true })} />
    </>
  );
}
