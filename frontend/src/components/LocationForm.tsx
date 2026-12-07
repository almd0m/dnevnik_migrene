import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthProvider";
import { useBackfill } from "../backfill/BackfillProvider";
import { supabase } from "../lib/supabase";

type Place = { name: string; latitude: number; longitude: number };

type GeocodingResult = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country?: string;
};

const placeLabel = (r: GeocodingResult) =>
  [r.name, r.admin1, r.country].filter(Boolean).join(", ");

type Props = {
  submitLabel: string;
  onSaved: () => void;
};

export function LocationForm({ submitLabel, onSaved }: Props) {
  const { session, profile, refreshProfile } = useAuth();
  const backfill = useBackfill();

  const [displayName, setDisplayName] = useState(
    profile?.display_name ?? session?.user.email?.split("@")[0] ?? "",
  );
  const [place, setPlace] = useState<Place | null>(
    profile
      ? {
          name: profile.location_name ?? "",
          latitude: profile.latitude,
          longitude: profile.longitude,
        }
      : null,
  );
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ name: q, count: "5", language: "en", format: "json" });
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: { results?: GeocodingResult[] } = await res.json();
        setResults(data.results ?? []);
        setSearchError(null);
      } catch (e) {
        if (!controller.signal.aborted) setSearchError(`Pretraga nije uspjela (${String(e)}).`);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const visibleResults = query.trim().length >= 2 ? results : [];

  function locateMe() {
    if (!navigator.geolocation) {
      setGeoError("Browser ne podržava određivanje lokacije.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPlace({
          name: "Moja lokacija",
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocating(false);
      },
      (err) => {
        setGeoError(`Lokacija nije dostupna: ${err.message}`);
        setLocating(false);
      },
      { timeout: 10_000 },
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!session || !place) return;
    setSaving(true);
    setSaveError(null);

    const { error } = await supabase.from("profiles").upsert({
      id: session.user.id,
      latitude: place.latitude,
      longitude: place.longitude,
      location_name: place.name.trim() || null,
      display_name: displayName.trim() || null,
    });

    if (error) {
      setSaveError(`Čuvanje nije uspjelo: ${error.message}`);
      setSaving(false);
      return;
    }
    await refreshProfile();
    backfill.start();
    setSaving(false);
    onSaved();
  }

  return (
    <form className="card stack" onSubmit={handleSubmit}>
      <label>
        Ime
        <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      </label>

      <label>
        Pretraži grad
        <input
          type="search"
          placeholder="npr. Podgorica"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {searchError && <p className="error">{searchError}</p>}
      {visibleResults.length > 0 && (
        <ul className="results">
          {visibleResults.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="result"
                onClick={() => {
                  setPlace({ name: placeLabel(r), latitude: r.latitude, longitude: r.longitude });
                  setResults([]);
                  setQuery("");
                }}
              >
                {placeLabel(r)}
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="secondary" onClick={locateMe} disabled={locating}>
        {locating ? "Određujem lokaciju…" : "Koristi moju lokaciju"}
      </button>
      {geoError && <p className="error">{geoError}</p>}

      {place && (
        <div className="selected">
          <label>
            Naziv lokacije
            <input
              value={place.name}
              onChange={(e) => setPlace({ ...place, name: e.target.value })}
            />
          </label>
          <p className="muted small">
            Koordinate: {place.latitude.toFixed(2)}, {place.longitude.toFixed(2)}
          </p>
        </div>
      )}

      {saveError && <p className="error">{saveError}</p>}
      <button type="submit" disabled={!place || saving}>
        {saving ? "Čuvam…" : submitLabel}
      </button>
    </form>
  );
}
