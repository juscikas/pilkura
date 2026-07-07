-- ============================================================
-- PILK — alerts v2 migracija (2026-07-06)
-- ============================================================
-- Paleidimas: Supabase SQL Editor -> įklijuok ir Run.
-- Saugu paleisti pakartotinai (naudoja IF NOT EXISTS / DO blokus).
--
-- KAS KEIČIASI:
-- 1. alerts: naujas match_mode (cheapest / closest / best_match)
-- 2. alerts: naujas brand (pasirenkamas filtras, pvz. "Neste")
-- 3. alerts: radius_km -> max_radius_km (aiškesnis pavadinimas,
--    reiškia "riba", ne "spindulys, kurį visada naudoja")
-- 4. Nauja telegram_links lentelė — susieja Supabase Auth vartotoją
--    su Telegram chat_id (konfigūracija per web paskyrą, pranešimai per botą)
--
-- (Kuro sąnaudų / grynosios naudos skaičiavimas ATŠAUKTAS —
--  best_match dabar tik kaina + atstumas, be user_profiles.)
-- ============================================================

-- ------------------------------------------------------------
-- 1) ALERTS — match_mode, brand, radius_km -> max_radius_km
-- ------------------------------------------------------------

-- match_mode: kaip renkam KURIĄ stotelę pranešimui, kai kelios
-- vienu metu atitinka target_price. best_match = kaina + atstumas
-- (normalizuotas balas), be kuro sąnaudų skaičiavimo.
alter table alerts
  add column if not exists match_mode text not null default 'best_match'
    check (match_mode in ('cheapest', 'closest', 'best_match'));

-- brand: pasirenkamas filtras (pvz. tik "Neste" stotelės). NULL = bet koks tinklas.
alter table alerts
  add column if not exists brand text;

-- radius_km -> max_radius_km (pervadinimas, reikšmė ta pati: riba,
-- kiek toli ieškom / kiek toli galim pranešti apie stotelę).
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_name = 'alerts' and column_name = 'radius_km'
  ) and not exists (
    select 1 from information_schema.columns
    where table_name = 'alerts' and column_name = 'max_radius_km'
  ) then
    alter table alerts rename column radius_km to max_radius_km;
  end if;
end $$;

-- Jei lentelė kurta iš naujo (be radius_km), užtikrinam, kad max_radius_km egzistuoja.
alter table alerts
  add column if not exists max_radius_km numeric(4,1) not null default 10
    check (max_radius_km > 0 and max_radius_km <= 50);

comment on column alerts.match_mode is
  'cheapest = absoliučiai pigiausia kvalifikuojanti stotelė; '
  'closest = artimiausia kvalifikuojanti; '
  'best_match = geriausias normalizuotas kainos+atstumo balas (be kuro sąnaudų)';

comment on column alerts.brand is
  'Pasirenkamas filtras pagal prekės ženklą (stations.company). NULL = bet koks.';

comment on column alerts.max_radius_km is
  'Max atstumas nuo alerto vietos, kuriame ieškom/pranešam apie stoteles. '
  'Riba taikoma VISIEMS režimams (net cheapest), kad neatsirastų pasiūlymų už 30km.';

-- ------------------------------------------------------------
-- 2) TELEGRAM_LINKS — susieja Supabase Auth vartotoją su Telegram
--    chat_id, kad botas žinotų, kam siųsti pranešimą.
--
--    Flow: vartotojas paspaudžia "Prijungti Telegram" web'e ->
--    gauna nuorodą t.me/<bot>?start=<link_token> -> Telegram
--    atsiunčia mums /start <link_token> -> randam eilutę pagal
--    link_token, užpildom chat_id ir linked_at.
-- ------------------------------------------------------------
create table if not exists telegram_links (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  link_token  uuid not null default gen_random_uuid(),  -- naudojamas /start deep link'e prieš susiejimą
  chat_id     bigint,                                   -- užpildomas, kai vartotojas paspaudžia /start botėje
  linked_at   timestamptz,                               -- null, kol dar nesusietas
  created_at  timestamptz not null default now()
);

create unique index if not exists idx_telegram_links_token on telegram_links (link_token);
create unique index if not exists idx_telegram_links_chat on telegram_links (chat_id) where chat_id is not null;

alter table telegram_links enable row level security;

drop policy if exists "Vartotojas mato tik savo telegram susiejima" on telegram_links;
create policy "Vartotojas mato tik savo telegram susiejima"
  on telegram_links for select using (auth.uid() = user_id);

drop policy if exists "Vartotojas kuria tik savo telegram susiejima" on telegram_links;
create policy "Vartotojas kuria tik savo telegram susiejima"
  on telegram_links for insert with check (auth.uid() = user_id);

-- PASTABA: chat_id/linked_at užpildymą atlieka Telegram bot serverio pusėje
-- per service_role raktą (ne per vartotojo sesiją), tai UPDATE policy
-- vartotojui sąmoningai nepridėta - jis pats negali "prisiskirti" svetimo chat_id.

grant select, insert on telegram_links to authenticated;

-- ------------------------------------------------------------
-- 3) GET_MUNICIPALITIES — pagalbinė funkcija frontend'ui.
--    PostgREST pagal nutylėjimą geography stulpelius grąžina kaip
--    WKB hex, ne kaip lat/lng skaičius, tai patogiau turėti RPC,
--    kuri jau atlieka ST_X/ST_Y konversiją serverio pusėje.
-- ------------------------------------------------------------
create or replace function get_municipalities()
returns table (name text, lat double precision, lng double precision)
language sql
stable
as $$
  select
    name,
    st_y(location::geometry) as lat,
    st_x(location::geometry) as lng
  from municipalities
  order by name;
$$;

grant execute on function get_municipalities() to anon, authenticated;
