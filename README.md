# Dnevnik migrene sa analizom vremenskih uslova

Veb-aplikacija u kojoj korisnik vodi dnevnik glavobolja, a sistem svakog sata
automatski povlači vremenske podatke (Open-Meteo), povezuje ih sa unosima i
prikazuje ličnu procjenu rizika od migrene za danas i sjutra.

Studentski projekat — UDG FIST, Savremene tehnologije (oblast: Neurologija).
Tim: Almedin Mekić, Aleksa Božović.

**Produkcija:** https://dnevnik-migrene.vercel.app

## Funkcionalnosti

- Registracija / prijava (Supabase Auth) i izbor lokacije (pretraga grada ili GPS).
- Dnevni check-in: „Danas bez glavobolje" ili „Imam glavobolju".
- Unos glavobolje: početak, trajanje, intenzitet 0–10, simptomi, okidači, lijek, napomena.
- Istorija unosa (`/entries`): lista, izmjena i brisanje sa potvrdom.
- Grafik (početna strana): dnevni pritisak ili promjena pritiska u 24h za posljednjih
  30 dana + prognoza, dani sa padom pritiska označeni, glavobolje kao stubići po
  intenzitetu, i rezime „glavobolja na X od Y dana sa padom pritiska".
- Procjena rizika za danas i sjutra (nizak / umjeren / visok) sa objašnjenjem.

## Arhitektura

```
 Browser (React + Vite, Recharts)  ── Vercel
     │  supabase-js (anon key + JWT korisnika)
     ▼
 Supabase
  ├─ Auth                       korisnici
  ├─ PostgreSQL + RLS           profiles, headache_entries, daily_checkins,
  │                             weather_readings; view daily_weather; RPC get_risk()
  ├─ pg_cron  (svaki sat, :05)  ── pg_net HTTP POST ──┐
  └─ Edge Function fetch-weather  ◄───────────────────┘
          │  Open-Meteo forecast API (bez ključa)
          ▼
     upsert u weather_readings (UNIQUE lokacija + sat)
```

- `frontend/` — React aplikacija (TypeScript). Logika bez UI-ja je u `src/lib/`
  i pokrivena Vitest testovima.
- `supabase/migrations/` — šema, RLS politike, cron, view-ovi i funkcija rizika.
- `supabase/functions/fetch-weather/` — Edge Function (Deno) koja povlači vrijeme.
- `supabase/scripts/` — demo podaci i ručna provjera procjene (nisu migracije).

### Model podataka

| Tabela / view       | Sadržaj                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| `profiles`          | korisnik, ime, lokacija (lat/lon)                                      |
| `headache_entries`  | unosi glavobolje                                                       |
| `daily_checkins`    | potvrđeni dani: sa glavoboljom / bez; dan bez reda = „nepoznato"       |
| `weather_readings`  | satni podaci: pritisak, temperatura, vlažnost; zajednički po lokaciji  |
| `daily_weather`     | view: dnevni prosjeci, promjena u odnosu na prethodni dan, kategorije  |

RLS: korisnik čita i mijenja samo svoje redove (`auth.uid() = user_id`);
vremenski podaci su javni za čitanje, a upisuje ih samo Edge Function (service role).
Trigger nad `headache_entries` automatski ažurira `daily_checkins` pri unosu,
izmjeni i brisanju glavobolje.

## Periodično povlačenje podataka

1. `pg_cron` job `fetch-weather-hourly` se izvršava svakog sata u :05.
2. Preko `pg_net` šalje POST na Edge Function `fetch-weather` sa tajnim zaglavljem
   `x-cron-secret` (URL i tajna se čitaju iz Supabase Vault-a, nisu u kodu).
3. Funkcija uzme sve jedinstvene lokacije korisnika (zaokružene na 0,01° ≈ 1 km),
   povuče satne podatke za juče, danas i naredna 2 dana (prognoza) sa Open-Meteo API-ja i
   uradi upsert — svježija prognoza prepisuje stariju za isti sat.
4. Kad korisnik prvi put podesi lokaciju, frontend poziva istu funkciju u režimu
   `backfill` (sa korisnikovim JWT-om) i učitava posljednja 92 dana istorije.

Provjera da cron radi (SQL Editor):

```sql
select max(fetched_at) from weather_readings;                       -- mora biti < 1h
select status_code, content, created from net._http_response order by created desc limit 3;
```

## Procjena rizika

Funkcija `get_risk()` (SQL, poziva se kao RPC) računa rizik samo za prijavljenog korisnika:

1. Svaki dan se opiše kategorijama: pritisak *pad* (≤ −3 hPa u odnosu na prethodni
   dan) / *stabilan* / *rast*, vlažnost *visoka* (≥ 80 %) / *normalna*,
   temperatura *nagla promjena* (≥ 5 °C) / *mirna*.
2. Za potvrđene dane iz posljednjih 180 dana broji se koliko je često korisnik imao
   glavobolju u svakoj kategoriji. Učestalost se „izglađuje" prema njegovom ukupnom
   prosjeku (Bayesovo izglađivanje), da nekoliko dana ne bi dalo ekstremne procente.
3. Za danas i sjutra (prognoza) uzima se najrizičnija kategorija koja ima bar 5 dana
   istorije: < 25 % nizak, 25–50 % umjeren, ≥ 50 % visok rizik.
4. Dok korisnik nema 14 potvrđenih dana, koristi se opšte pravilo: pad pritiska
   od 5 hPa ili više = umjeren rizik, inače nizak.

Sve konstante su na jednom mjestu: `risk_params()` u migraciji `..._risk.sql`.

## Pokretanje lokalno

```bash
cd frontend
cp .env.example .env   # upisati Supabase URL i anon key (NIKAD service role key)
npm install
npm run dev            # http://localhost:5173
npm test               # Vitest
npm run lint           # oxlint
npm run build          # provjera tipova + produkcijski build u dist/
```

Rute: `/login`, `/register`, `/setup-location`, `/` (check-in, rizik, grafik),
`/entries` (istorija), `/entries/new`, `/entries/:id/edit`, `/settings`.

## Backend (Supabase CLI)

```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push --remote                 # migracije
npx supabase functions deploy fetch-weather   # Edge Function (verify_jwt = false iz config.toml)
npx supabase secrets set CRON_SECRET=<vrijednost>
```

Vault tajne (`project_url`, `cron_secret`) se jednom ručno kreiraju u SQL Editoru
sa `vault.create_secret(...)` i ne čuvaju se u repou.

## Deploy (Vercel)

Projekat na Vercelu ima **Root Directory = `frontend`**. `frontend/vercel.json`
sadrži SPA rewrite, tako da rute kao `/entries` rade i nakon osvježavanja strane.
Environment varijable (Production): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

```bash
cd frontend
npx vercel link
npx vercel env add VITE_SUPABASE_URL production
npx vercel env add VITE_SUPABASE_ANON_KEY production
npx vercel deploy --prod
```

Site URL i Redirect URLs za Supabase Auth (link za potvrdu emaila) su deklarisani u
`supabase/config.toml` i šalju se sa `npx supabase config push`. U fajlu su namjerno
samo ta dva ključa, pa push ne mijenja ostala auth podešavanja (provjera: `npx supabase config diff`).

## Demo podaci

Za odbranu se koristi poseban demo nalog (email upisan u skriptama).

- `supabase/scripts/seed_demo.sql` — generiše 60 dana demo istorije (briše prethodne
  demo podatke tog naloga i odbija da radi na nalogu sa stvarnim unosima).
- `supabase/scripts/seed_demo_topup.sql` — **ništa ne briše**, samo popunjava završene
  dane bez zapisa do juče. Pokrenuti dan pred odbranu:

```bash
npx supabase db query --remote --yes -f supabase/scripts/seed_demo_topup.sql
```

- `supabase/scripts/verify_risk.sql` — ručna provjera brojeva iz procjene rizika.
