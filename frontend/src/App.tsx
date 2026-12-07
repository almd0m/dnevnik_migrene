import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { PublicOnly, RequireProfile, RequireSession } from "./auth/guards";
import { BackfillProvider } from "./backfill/BackfillProvider";
import { Layout } from "./components/Layout";
import { DarkMode } from "./pages/DarkMode";
import { EditEntry } from "./pages/EditEntry";
import { EntryHistory } from "./pages/EntryHistory";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { NewEntry } from "./pages/NewEntry";
import { Register } from "./pages/Register";
import { Settings } from "./pages/Settings";
import { SetupLocation } from "./pages/SetupLocation";
import { Welcome } from "./pages/Welcome";
import { RiskProvider } from "./risk/RiskProvider";

export default function App() {
  return (
    <AuthProvider>
      <BackfillProvider>
        <RiskProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<PublicOnly />}>
                <Route path="/welcome" element={<Welcome />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
              </Route>

              <Route element={<RequireSession />}>
                <Route path="/setup-location" element={<SetupLocation />} />
                <Route element={<RequireProfile />}>
                  <Route path="/dark" element={<DarkMode />} />
                  <Route element={<Layout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="/entries" element={<EntryHistory />} />
                    <Route path="/entries/new" element={<NewEntry />} />
                    <Route path="/entries/:id/edit" element={<EditEntry />} />
                    <Route path="/settings" element={<Settings />} />
                  </Route>
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </RiskProvider>
      </BackfillProvider>
    </AuthProvider>
  );
}
