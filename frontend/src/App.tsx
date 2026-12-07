import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { PublicOnly, RequireProfile, RequireSession } from "./auth/guards";
import { BackfillProvider } from "./backfill/BackfillProvider";
import { Layout } from "./components/Layout";
import { EditEntry } from "./pages/EditEntry";
import { EntryHistory } from "./pages/EntryHistory";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { NewEntry } from "./pages/NewEntry";
import { Register } from "./pages/Register";
import { Settings } from "./pages/Settings";
import { SetupLocation } from "./pages/SetupLocation";

export default function App() {
  return (
    <AuthProvider>
      <BackfillProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PublicOnly />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            <Route element={<RequireSession />}>
              <Route element={<Layout />}>
                <Route path="/setup-location" element={<SetupLocation />} />
                <Route element={<RequireProfile />}>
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
      </BackfillProvider>
    </AuthProvider>
  );
}
