import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { LocationForm } from "../components/LocationForm";

export function Settings() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <h1>Podešavanja</h1>
      <p className="muted">
        Trenutna lokacija: <strong>{profile?.location_name ?? "bez naziva"}</strong>
      </p>
      <LocationForm submitLabel="Sačuvaj lokaciju" onSaved={() => navigate("/")} />
    </>
  );
}
