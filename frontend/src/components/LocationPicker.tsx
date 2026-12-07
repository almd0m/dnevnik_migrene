import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthProvider";
import { useBackfill } from "../backfill/BackfillProvider";
import { CITIES, type Place } from "../lib/cities";
import { supabase } from "../lib/supabase";
import { Icon } from "./Icon";
import { MapScene } from "./Illustrations";

type GeocodingResult = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country?: string;
};

const placeLabel = (r: GeocodingResult) => [r.name, r.country].filter(Boolean).join(", ");

type Props = {
  submitLabel: string;
  onSaved: () => void;
  onCancel?: () => void;
};

/** Saves profiles.latitude/longitude/location_name, then loads 92 days of weather history. */
export function LocationPicker({ submitLabel, onSaved, onCancel }: Props) {
  const { session, profile, refreshProfile } = useAuth();
  const backfill = useBackfill();

  const [place, setPlace] = useState<Place | null>(
    profile
      ? { name: profile.location_name ?? "Moja lokacija", latitude: profile.latitude, longitude: profile.longitude }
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
        setPlace({ name: "Moja lokacija", latitude: pos.coords.latitude, longitude: pos.coords.longitude });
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

    const metaName = session.user.user_metadata?.display_name as string | undefined;
    const { error } = await supabase.from("profiles").upsert({
      id: session.user.id,
      latitude: place.latitude,
      longitude: place.longitude,
      location_name: place.name.trim() || null,
      display_name: profile?.display_name ?? metaName ?? session.user.email?.split("@")[0] ?? null,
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

  const isPicked = (c: Place) =>
    place !== null && Math.abs(place.latitude - c.latitude) < 0.005 && Math.abs(place.longitude - c.longitude) < 0.005;

  return (
    <form className="location" onSubmit={handleSubmit}>
      <div className="location-map">
        <MapScene name={place?.name ?? null} />
      </div>

      <div className="location-controls">
        <button type="button" className="btn btn-outline btn-block" onClick={locateMe} disabled={locating}>
          <Icon name="locate" size={18} className="accent" />
          {locating ? "Određujem lokaciju…" : "Koristi moju trenutnu lokaciju"}
        </button>
        {geoError && <p className="error">{geoError}</p>}

        <div className="field-label">Ili izaberi grad</div>
        <div className="chips">
          {CITIES.map((c) => (
            <button
              key={c.name}
              type="button"
              className="chip chip-solid"
              aria-pressed={isPicked(c)}
              onClick={() => setPlace(c)}
            >
              {c.name}
            </button>
          ))}
        </div>

        <label className="field">
          Drugi grad
          <input
            type="search"
            placeholder="Pretraži, npr. Sarajevo"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {searchError && <p className="error">{searchError}</p>}
        {visibleResults.length > 0 && (
          <ul className="search-results">
            {visibleResults.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    setPlace({ name: r.name, latitude: r.latitude, longitude: r.longitude });
                    setResults([]);
                    setQuery("");
                  }}
                >
                  <Icon name="pin" size={18} />
                  {placeLabel(r)}
                  {r.admin1 && <span className="muted"> · {r.admin1}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="location-spacer" />
        <p className="location-note">
          Prvo učitavamo vrijeme za posljednja tri mjeseca, pa grafik odmah ima smisla.
        </p>
        {saveError && (
          <p className="error" role="alert">
            {saveError}
          </p>
        )}
        <div className="location-actions">
          {onCancel && (
            <button type="button" className="btn btn-outline btn-lg" onClick={onCancel}>
              Odustani
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-lg" disabled={!place || saving}>
            {saving ? "Čuvam…" : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
