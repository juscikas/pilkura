# PILK — web frontend

Next.js (App Router) + Supabase Auth (magic link) + alertų valdymas.

## Paleidimas lokaliai

1. `npm install`
2. Nukopijuok `.env.local.example` į `.env.local` ir įrašyk savo Supabase
   projekto `NEXT_PUBLIC_SUPABASE_URL` bei `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   (Supabase Dashboard → Project Settings → API).
3. Paleisk `alerts-v2-migration.sql` Supabase SQL Editor'e (jei dar
   nepaleidai) — jis prideda `match_mode`, `brand`, `max_radius_km`,
   `telegram_links` lentelę ir `get_municipalities()` funkciją.
4. `npm run dev` → http://localhost:3000

## Kaip veikia prisijungimas

Magic link (be slaptažodžio): `/login` → įvedi el. paštą →
`supabase.auth.signInWithOtp()` → gauni nuorodą paštu → paspaudi →
`/auth/callback` iškeičia kodą į sesiją → nukreipia į `/alerts`.

`src/proxy.ts` (buvęs `middleware.ts` — Next.js 16 pervadino šitą
failų konvenciją) tikrina sesiją kiekvienam request'ui ir nukreipia
neprisijungusius į `/login`.

**Svarbu dev metu:** Supabase numatytas email siuntėjas turi žemą
limitą (keli laiškai per valandą). Jei testuoji dažnai ir laiškai
nustoja ateiti, arba sulauksi rate-limit klaidos formoje, tai reiškia
limitą — nereikia papildomo SMTP tik lokaliam testavimui, bet
pagalvok apie tai prieš realius vartotojus (Resend/SendGrid/Postmark
per Authentication → SMTP Settings).

## Struktūra

- `src/lib/supabase/client.ts` — Supabase klientas naršyklei (Client Components)
- `src/lib/supabase/server.ts` — Supabase klientas serveriui (Server Components/Actions)
- `src/proxy.ts` — sesijos atnaujinimas + apsaugotų puslapių nukreipimas
- `src/app/login/page.tsx` — magic link forma
- `src/app/auth/callback/route.ts` — keičia magic link kodą į sesiją
- `src/app/alerts/page.tsx` — pagrindinis alertų puslapis (server component)
- `src/app/alerts/AlertForm.tsx` — naujo alerto forma (kuro tipas, kaina,
  režimas, brand, max atstumas, vieta per geolocation arba savivaldybę)
- `src/app/alerts/AlertsList.tsx` — esamų alertų sąrašas (pristabdyti/trinti)
- `src/app/alerts/actions.ts` — server actions (createAlert, deleteAlert,
  toggleAlertActive, signOut)

## Kas dar NEPADARYTA (kiti žingsniai)

1. **Telegram bot** — `telegram_links` lentelė jau paruošta DB, bet
   nėra nei bot serverio kodo, nei "Prijungti Telegram" mygtuko UI.
2. **Adreso paieška** (gatvė, pašto kodas) — dabar vieta nustatoma tik
   per naršyklės geolocation arba savivaldybės dropdown; laisvo adreso
   įvedimo per Registrų centrą dar nėra.
3. **Cron/daily-update** dar nesiunčia pranešimų pagal naują
   `match_mode`/`brand`/`max_radius_km` logiką — reikia parašyti
   užklausą, kuri parenka teisingą stotelę pagal režimą.
4. Vizualus dizainas minimalus (funkcinis MVP) — dar netaikytas
   nuoseklus brand/dizaino sluoksnis.
