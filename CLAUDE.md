# Dnevnik migrene sa analizom vremenskih uslova

Studentski timski projekat (UDG FIST, Savremene tehnologije, oblast Neurologija).
Tim: Almedin Mekić, Aleksa Božović. Rok za implementaciju: 11.12.2026, zatim odbrana.

## Cilj
Veb-aplikacija u kojoj korisnik vodi strukturisan dnevnik glavobolja, a sistem
periodično povlači vremenske podatke (pritisak, temperatura, vlažnost) sa Open-Meteo
API-ja, povezuje ih sa unosima i prikazuje procjenu rizika od migrene za naredne dane.
Zahtjev predmeta: aplikacija MORA periodično povlačiti podatke, obrađivati ih i
prikazivati korisnicima.

## Stack
- Frontend: React + Vite, Recharts
- Backend: Supabase (PostgreSQL, Auth, RLS, Edge Functions, pg_cron)
- Podaci: Open-Meteo forecast API + archive API (za istorijski backfill), bez API ključa
- Deploy: Vercel; kod na GitHubu

## Model podataka (planirano)
- profiles: korisnik + lokacija (koordinate)
- weather_readings: lokacija, vrijeme, pressure_msl, surface_pressure, temperature_2m,
  relative_humidity_2m, fetched_at; UNIQUE (lokacija, vrijeme)
- headache_entries: korisnik, početak, trajanje, intenzitet 0-10, simptomi, okidači, lijek, napomena
- izvedeno: promjena pritiska u 24h (ključni signal rizika)
- RLS: korisnik vidi samo svoje unose; vremenski podaci javni za čitanje

## Pravila rada
- Prije pisanja koda predloži plan i sačekaj odobrenje.
- Male, fokusirane izmjene; ne prepisuj cijele fajlove bez potrebe.
- Nikad ne commituj tajne (.env, service role key). Koristi .env.example.
- Kod i nazivi na engleskom, objašnjenja meni na crnogorskom.
- Projekat je prototip za odbranu: jednostavno i funkcionalno ispred savršenog.
