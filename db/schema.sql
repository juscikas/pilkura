
create extension if not exists postgis;

create table if not exists municipalities (
  id            bigint generated always as identity primary key,
  name          text not null unique,          -- pvz. "Vilniaus m. sav."
  location      geography(point, 4326) not null, -- centro koordinatė
  station_count integer not null default 0      -- kiek degalinių čia (info/rikiavimui)
);

create table if not exists stations (
  id             uuid primary key default gen_random_uuid(),
  company        text not null,                  -- prekės ženklas, pvz. "Neste"
  municipality   text not null,                  -- iš LEA duomenų
  address        text not null,
  location       geography(point, 4326) not null,-- lat/lng viename lauke
  geo_quality    text not null default 'municipality'
                   check (geo_quality in ('exact','brand-area','municipality')),
  place_id       text,                           -- Google Place ID (gali būti null)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists idx_stations_location on stations using gist (location);
create index if not exists idx_stations_company on stations (company);

create table if not exists station_prices (
  id            bigint generated always as identity primary key,
  station_id    uuid not null references stations(id) on delete cascade,
  fuel_type     text not null check (fuel_type in ('diesel','petrol95','lpg')),
  price         numeric(5,3) not null check (price > 0 and price < 10),
  source        text not null default 'lea' check (source in ('lea','user')),
  reported_by   uuid references auth.users(id),  -- null, jei šaltinis = LEA
  reported_at   timestamptz not null default now()
);

create index if not exists idx_prices_station_fuel_time
  on station_prices (station_id, fuel_type, reported_at desc);

create table if not exists alerts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  fuel_type      text not null check (fuel_type in ('diesel','petrol95','lpg')),
  target_price   numeric(5,3) not null check (target_price > 0 and target_price < 10),
  location       geography(point, 4326) not null,
  location_label text not null,        -- žmogui skaitomas pavadinimas, pvz. "Ukmergė"
  radius_km      numeric(4,1) not null default 10 check (radius_km > 0 and radius_km <= 50),
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists idx_alerts_user on alerts (user_id);
create index if not exists idx_alerts_active on alerts (active) where active = true;

create table if not exists notifications_log (
  id          bigint generated always as identity primary key,
  alert_id    uuid not null references alerts(id) on delete cascade,
  station_id  uuid not null references stations(id) on delete cascade,
  price       numeric(5,3) not null,
  sent_at     timestamptz not null default now()
);

create index if not exists idx_notif_alert on notifications_log (alert_id, sent_at desc);

grant select on stations, station_prices, municipalities to anon, authenticated;

grant select, insert, update, delete on alerts to authenticated;
grant select on notifications_log to authenticated;

alter table alerts enable row level security;
alter table notifications_log enable row level security;

create policy "Vartotojas mato tik savo alertus"
  on alerts for select using (auth.uid() = user_id);
create policy "Vartotojas kuria tik savo alertus"
  on alerts for insert with check (auth.uid() = user_id);
create policy "Vartotojas keičia tik savo alertus"
  on alerts for update using (auth.uid() = user_id);
create policy "Vartotojas trina tik savo alertus"
  on alerts for delete using (auth.uid() = user_id);

alter table municipalities enable row level security;
create policy "Visi gali skaityti savivaldybes" on municipalities for select using (true);

alter table stations enable row level security;
alter table station_prices enable row level security;
create policy "Visi gali skaityti degalines" on stations for select using (true);
create policy "Visi gali skaityti kainas" on station_prices for select using (true);

create or replace view current_prices as
select distinct on (station_id, fuel_type)
  station_id, fuel_type, price, source, reported_at
from station_prices
order by station_id, fuel_type, reported_at desc;

grant select on current_prices to anon, authenticated;
