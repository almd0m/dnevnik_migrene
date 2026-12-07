import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { StepBar } from "../components/AuthShell";
import { LocationPicker } from "../components/LocationPicker";

export function SetupLocation() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  // Location is changed in Profil once a profile exists.
  if (profile) return <Navigate to="/" replace />;

  return (
    <div className="onboarding">
      <header className="onboarding-head">
        <StepBar step={2} total={2} />
      </header>
      <div className="onboarding-body">
        <h1>Gdje živiš?</h1>
        <p className="lead">Za to mjesto pratimo pritisak, temperaturu i vlažnost, svaki sat.</p>
        <LocationPicker submitLabel="Gotovo" onSaved={() => navigate("/", { replace: true })} />
      </div>
    </div>
  );
}
