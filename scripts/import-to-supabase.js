// import-to-supabase.js
// Įkelia municipalities.json + stations-with-placeid.json duomenis
// į Supabase (Postgres) lenteles, kurias sukūrėme per schema.sql.
//
// PARUOŠIMAS:
//   npm install pg dotenv
//   Nukopijuok .env.example -> .env (scripts\ aplanke), įrašyk DATABASE_URL.
//
// PALEIDIMAS:
//   node import-to-supabase.js

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const CONNECTION_STRING = process.env.DATABASE_URL;
if (!CONNECTION_STRING) {
  console.error("❌  DATABASE_URL nenustatytas .env faile.");
  process.exit(1);
}

// Duomenų failai guli data\ aplanke, šalia scripts\ (žr. reorganize-pilk.ps1).
const DATA_DIR = path.join(__dirname, "..", "data");

// Jei true — prieš importuojant IŠTRINS senus stations/prices/municipalities
// įrašus (naudinga, jei paleidi antrą kartą ir nenori dublikatų).
// Vartotojų alertų (alerts) tai NELIEČIA.
const CLEAR_EXISTING = true;

async function main() {
  const client = new Client({ connectionString: CONNECTION_STRING });
  await client.connect();
  console.log("✅ Prisijungta prie Supabase\n");

  if (CLEAR_EXISTING) {
    console.log("🧹 Valau senus duomenis (stations, station_prices, municipalities)...");
    await client.query("truncate station_prices, stations, municipalities restart identity cascade;");
  }

  // ---------- 1) MUNICIPALITIES ----------
  const cities = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "cities.json"), "utf-8"));
  console.log(`🚀 Importuoju ${cities.length} savivaldybių...`);
  for (const c of cities) {
    await client.query(
      `insert into municipalities (name, location, station_count)
       values ($1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, $4)
       on conflict (name) do update set location = excluded.location, station_count = excluded.station_count`,
      [c.m, c.lng, c.lat, c.n]
    );
  }
  console.log("   ✅ Savivaldybės importuotos\n");

  // ---------- 2) STATIONS + STATION_PRICES ----------
  const stations = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "stations-with-placeid.json"), "utf-8")
  );
  console.log(`🚀 Importuoju ${stations.length} degalinių ir jų kainas...`);

  let done = 0;
  for (const s of stations) {
    const res = await client.query(
      `insert into stations (company, municipality, address, location, geo_quality, place_id)
       values ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6, $7)
       returning id`,
      [s.company, s.municipality, s.address, s.lng, s.lat, s.geoQuality, s.placeId || null]
    );
    const stationId = res.rows[0].id;

    const fuelMap = { diesel: s.prices.diesel, petrol95: s.prices.petrol95, lpg: s.prices.lpg };
    for (const [fuelType, price] of Object.entries(fuelMap)) {
      if (price == null) continue;
      await client.query(
        `insert into station_prices (station_id, fuel_type, price, source, reported_at)
         values ($1, $2, $3, 'lea', $4)`,
        [stationId, fuelType, price, s.date ? new Date(s.date) : new Date()]
      );
    }

    done++;
    if (done % 100 === 0) console.log(`   ${done}/${stations.length} degalinių...`);
  }

  console.log(`\n✅ Baigta! Importuota ${done} degalinių su kainomis.\n`);

  const check = await client.query(
    `select
       (select count(*) from municipalities) as municipalities,
       (select count(*) from stations) as stations,
       (select count(*) from station_prices) as prices,
       (select count(*) from current_prices) as current_prices`
  );
  console.log("=== PATIKRA (kiek įrašų kiekvienoje lentelėje) ===");
  console.log(check.rows[0]);

  await client.end();
}

main().catch((e) => {
  console.error("❌ Klaida:", e.message);
  process.exit(1);
});