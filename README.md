# Dnevnik migrene sa analizom vremenskih uslova

Veb-aplikacija u kojoj korisnik vodi dnevnik glavobolja, a sistem svakog sata
automatski povlači vremenske podatke (Open-Meteo), povezuje ih sa unosima i
prikazuje ličnu procjenu rizika od migrene za danas i sjutra.

Studentski projekat — UDG FIST, Savremene tehnologije (oblast: Neurologija).
Tim: Almedin Mekić, Aleksa Božović.

**Produkcija:** https://dnevnik-migrene.vercel.app

## Funkcionalnosti

- Početna strana za goste (`/welcome`), registracija / prijava (Supabase Auth) i izbor
  lokacije (mapa, ponuđeni gradovi, pretraga ili GPS).
- Dnevni check-in: „Dobro sam" ili „Boli me".
- Unos glavobolje: početak, trajanje, intenzitet 0–10, simptomi, okidači, lijek, napomena.
- Istorija (`/entries`): mjesečni kalendar (glavobolja / bez glavobolje / nije upisano),
  statistika mjeseca (broj dana, prosječna jačina, najčešći okidač), izmjena i brisanje.
- Izmjena unosa prikazuje „Vrijeme tog dana" (pritisak, promjena, vlažnost).
- Grafik (početna strana): dnevni pritisak ili promjena pritiska u 24h za posljednjih
  30 dana + prognoza, dani sa padom pritiska označeni, glavobolje kao stubići po
  intenzitetu, i „Tvoj obrazac" (koliko češće glavobolja dolazi uz pad pritiska).
- Procjena rizika za naredne dane (nizak / umjeren / visok) sa objašnjenjem i
  trenutni pritisak, temperatura i vlažnost iz posljednjeg satnog očitavanja.
- Mrak režim (`/dark`): zatamnjen ekran za vrijeme napada; „Boli me" odmah bilježi
  glavobolju i mjeri trajanje, „Prošlo je" upisuje trajanje i otvara izmjenu.
- Brisanje naloga (Profil → Opasna zona): potvrda ukucavanjem `OBRIŠI`, briše nalog
  i sve podatke korisnika.

### Izgled

Tamna tema po dizajnu iz `design/` (mobilni i desktop ekrani). Boje su CSS varijable
u `src/index.css`, fontovi Outfit (naslovi) i Inter (tekst) su lokalni (`@fontsource`,
bez Google CDN-a), ikonice i ilustracije su inline SVG. Animacije se gase kad sistem
traži smanjeno kretanje (`prefers-reduced-motion`). Ispod 900 px navigacija je donja
traka, od 900 px bočni meni koji se može skupiti (stanje se pamti u `localStorage`).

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
  ├─ Edge Function fetch-weather  ◄───────────────────┘
  │       │  Open-Meteo forecast API (bez ključa)
  │       ▼
  │  upsert u weather_readings (UNIQUE lokacija + sat)
  └─ Edge Function delete-account  (JWT korisnika → auth.admin.deleteUser)
```

- `frontend/` — React aplikacija (TypeScript). Logika bez UI-ja je u `src/lib/`
  i pokrivena Vitest testovima.
- `supabase/migrations/` — šema, RLS politike, cron, view-ovi i funkcija rizika.
- `supabase/functions/fetch-weather/` — Edge Function (Deno) koja povlači vrijeme.
- `supabase/functions/delete-account/` — Edge Function za brisanje sopstvenog naloga.
- `design/` — dizajn ekrana (`.dc.html`) po kom je urađen izgled.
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

Rute: `/welcome` (gost; `/` bez prijave vodi ovdje), `/login`, `/register`,
`/setup-location`, `/` (rizik, check-in, grafik), `/entries` (istorija),
`/entries/new`, `/entries/:id/edit`, `/settings` (profil), `/dark` (mrak režim).

## Brisanje naloga

Edge Function `delete-account` (`verify_jwt = true` u `config.toml`):

1. Korisnika čita isključivo iz JWT-a u `Authorization` zaglavlju (`auth.getUser`);
   tijelo zahtjeva se ignoriše, pa niko ne može obrisati tuđi nalog.
2. Briše ga sa `auth.admin.deleteUser`. Service role ključ postoji samo kao Supabase
   tajna funkcije, nikad u frontendu ni u repou.
3. Ostalo briše baza: `profiles` → `headache_entries` / `daily_checkins` imaju
   `ON DELETE CASCADE` od `auth.users`. Vremenski podaci su zajednički i ostaju.

U aplikaciji: Profil → Opasna zona → „Obriši nalog" → ukucati `OBRIŠI` → odjava i
povratak na `/welcome` sa porukom „Nalog je obrisan.".

## Backend (Supabase CLI)

```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push --remote                 # migracije
npx supabase functions deploy fetch-weather   # Edge Function (verify_jwt = false iz config.toml)
npx supabase functions deploy delete-account  # Edge Function (verify_jwt = true)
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
