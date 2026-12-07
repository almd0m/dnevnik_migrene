# Dnevnik migrene sa analizom vremenskih uslova

Veb-aplikacija za vođenje dnevnika glavobolja sa automatskim povezivanjem
vremenskih podataka (Open-Meteo) i procjenom rizika od migrene.

Studentski projekat — UDG FIST, Savremene tehnologije.
Tim: Almedin Mekić, Aleksa Božović.

## Struktura

- `frontend/` — React + Vite aplikacija (deploy: Vercel)
- `supabase/` — migracije baze i Edge Functions (Supabase CLI)

## Pokretanje (frontend)

```bash
cd frontend
cp .env.example .env   # upisati Supabase URL i anon key (NIKAD service role key)
npm install
npm run dev            # http://localhost:5173
npm test               # Vitest: računanje dana (Europe/Podgorica), validacija forme
npm run build          # provjera tipova + produkcijski build u dist/
```

Ako je u Supabase uključena potvrda emaila, u Dashboard → Authentication →
URL Configuration dodati `http://localhost:5173` (Site URL / Redirect URLs).

Rute: `/login`, `/register`, `/setup-location` (obavezno dok nema profila),
`/` (dnevni check-in), `/entries/new`, `/settings` (promjena lokacije).

## Backend (Supabase CLI 3.x)

```bash
npx supabase db push --remote                 # migracije
npx supabase functions deploy fetch-weather   # Edge Function (verify_jwt = false iz config.toml)
npx supabase secrets set CRON_SECRET=<vrijednost>
```

Vault tajne (`project_url`, `cron_secret`) se jednom ručno kreiraju u SQL Editoru
sa `vault.create_secret(...)` i ne čuvaju se u repou.
