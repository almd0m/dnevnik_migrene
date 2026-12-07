import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthProvider";
import { DeleteAccountDialog } from "../components/DeleteAccountDialog";
import { Icon } from "../components/Icon";
import { LocationPicker } from "../components/LocationPicker";
import { initials, timeAgo } from "../lib/format";
import { loadLastFetch, loadLocation } from "../lib/homeData";
import { supabase } from "../lib/supabase";

function NameEditor({ onDone }: { onDone: () => void }) {
  const { session, profile, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.display_name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name.trim() || null })
      .eq("id", session!.user.id);
    setSaving(false);
    if (error) {
      setError(`Čuvanje nije uspjelo: ${error.message}`);
      return;
    }
    await refreshProfile();
    onDone();
  }

  return (
    <form className="name-editor" onSubmit={save}>
      <label className="field">
        Ime
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="row-actions">
        <button type="button" className="btn btn-outline btn-sm" onClick={onDone}>
          Odustani
        </button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
          {saving ? "Čuvam…" : "Sačuvaj"}
        </button>
      </div>
    </form>
  );
}

export function Settings() {
  const { session, profile, signOut } = useAuth();
  const [editingName, setEditingName] = useState(false);
  const [editingPlace, setEditingPlace] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lastFetch, setLastFetch] = useState<string | null>(null);

  const userId = session!.user.id;
  useEffect(() => {
    let cancelled = false;
    loadLocation(userId)
      .then((loc) => (loc ? loadLastFetch(loc) : null))
      .then((t) => !cancelled && setLastFetch(t ? timeAgo(t, new Date()) : null))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, profile?.latitude, profile?.longitude]);

  const name = profile?.display_name ?? session?.user.email?.split("@")[0] ?? "";

  return (
    <div className="settings-page">
      <header className="page-head">
        <h1>Profil</h1>
      </header>

      <div className="settings-grid">
        <div className="settings-col">
          <section className="card profile-card">
            <span className="avatar avatar-lg">{initials(profile?.display_name ?? session?.user.email)}</span>
            {editingName ? (
              <NameEditor onDone={() => setEditingName(false)} />
            ) : (
              <>
                <div className="profile-card-text">
                  <div className="profile-name">{name}</div>
                  <div className="profile-email">{session?.user.email}</div>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingName(true)}>
                  Uredi
                </button>
              </>
            )}
          </section>

          <section>
            <h2 className="section-label">LOKACIJA</h2>
            {editingPlace ? (
              <div className="card">
                <LocationPicker
                  submitLabel="Sačuvaj lokaciju"
                  onSaved={() => setEditingPlace(false)}
                  onCancel={() => setEditingPlace(false)}
                />
              </div>
            ) : (
              <button type="button" className="list-card" onClick={() => setEditingPlace(true)}>
                <Icon name="pin" size={22} strokeWidth={1.8} className="accent" />
                <span className="list-card-text">
                  <span className="list-card-title">{profile?.location_name ?? "Moja lokacija"}</span>
                  <span className="list-card-sub">
                    {lastFetch ? `Vrijeme osvježeno ${lastFetch}` : "Vrijeme se osvježava svakog sata"}
                  </span>
                </span>
                <span className="accent">Promijeni</span>
              </button>
            )}
          </section>
        </div>

        <div className="settings-col">
          <section>
            <h2 className="section-label">PODACI</h2>
            <div className="card info-row">
              <Icon name="info" size={22} strokeWidth={1.8} />
              <span>
                Vremenski podaci: Open-Meteo, svaki sat. Procjena rizika nije medicinski savjet. Tvoje unose vidiš samo
                ti.
              </span>
            </div>
          </section>

          <button type="button" className="btn btn-danger-outline btn-lg btn-block" onClick={() => void signOut()}>
            Odjavi se
          </button>

          <section className="danger-zone" aria-labelledby="danger-title">
            <h2 id="danger-title" className="section-label danger">
              OPASNA ZONA
            </h2>
            <div className="card danger-card">
              <div>
                <div className="list-card-title">Obriši nalog</div>
                <p className="list-card-sub">Trajno briše nalog, profil, sve unose i check-in-ove.</p>
              </div>
              <button type="button" className="btn btn-danger" onClick={() => setDeleting(true)}>
                Obriši nalog
              </button>
            </div>
          </section>
        </div>
      </div>

      <DeleteAccountDialog open={deleting} onClose={() => setDeleting(false)} />
    </div>
  );
}
