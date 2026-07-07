// sync-corrections-to-db.js
// Sinchronizuoja VISUS šios sesijos pataisymus (susidūrimų sprendimą,
// Papynaujis pataisymą, ir t.t.) su Supabase duomenų baze.
//
// Atnaujina TIK stations lentelę (location, geo_quality, place_id) —
// NEKELIA naujų kainų įrašų (tos jau importuotos anksčiau, nesikeičia).
//
// PARUOŠIMAS: npm install pg dotenv (jei dar neįdiegta)
//             Nukopijuok .env.example -> .env, įrašyk DATABASE_URL.
// PALEIDIMAS: node sync-corrections-to-db.js

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const CONNECTION_STRING = process.env.DATABASE_URL;
if (!CONNECTION_STRING) {
  console.error("❌  DATABASE_URL nenustatytas .env faile.");
  process.exit(1);
}

const DATA_DIR = path.join(__dirname, "..", "data");
const DRY_RUN = false; // ← pirmą kartą palik true

async function main() {
  const stations = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "stations-with-placeid.json"), "utf-8")
  );

  const client = new Client({ connectionString: CONNECTION_STRING });
  await client.connect();
  console.log("✅  Prisijungta prie Supabase\n");

  let updated = 0, unchanged = 0, notFound = 0;
  const changes = [];

  for (const s of stations) {
    const existing = await client.query(
      `select id, ST_Y(location::geometry) as lat, ST_X(location::geometry) as lng, geo_quality, place_id
       from stations where company = $1 and address = $2 limit 1`,
      [s.company, s.address]
    );

    if (!existing.rows.length) { notFound++; continue; }

    const row = existing.rows[0];
    const latChanged = Math.abs(row.lat - s.lat) > 0.0001;
    const lngChanged = Math.abs(row.lng - s.lng) > 0.0001;
    const qualityChanged = row.geo_quality !== s.geoQuality;
    const placeIdChanged = (row.place_id || null) !== (s.placeId || null);

    if (latChanged || lngChanged || qualityChanged || placeIdChanged) {
      changes.push({
        address: s.address,
        from: { lat: row.lat, lng: row.lng, q: row.geo_quality, pid: row.place_id },
        to: { lat: s.lat, lng: s.lng, q: s.geoQuality, pid: s.placeId },
      });

      if (!DRY_RUN) {
        await client.query(
          `update stations set location = ST_SetSRID(ST_MakePoint($1,$2),4326)::geography,
             geo_quality = $3, place_id = $4, updated_at = now()
           where id = $5`,
          [s.lng, s.lat, s.geoQuality, s.placeId, row.id]
        );
      }
      updated++;
    } else {
      unchanged++;
    }
  }

  console.log(`=== ${DRY_RUN ? "PLANAS (DRY RUN)" : "REZULTATAS"} ===`);
  console.log(`Pakeista: ${updated}`);
  console.log(`Nepakitę: ${unchanged}`);
  console.log(`Nerasta bazėje (nauja?): ${notFound}\n`);

  if (DRY_RUN) {
    console.log("Pavyzdiniai pakeitimai (pirmi 10):");
    changes.slice(0, 10).forEach((c) => {
      console.log(`\n  ${c.address}`);
      console.log(`    iš: ${c.from.lat},${c.from.lng} [${c.from.q}] pid:${c.from.pid ? "yra" : "nėra"}`);
      console.log(`    į:  ${c.to.lat},${c.to.lng} [${c.to.q}] pid:${c.to.pid ? "yra" : "nėra"}`);
    });
    console.log(`\n🧪  DRY_RUN = true — niekas dar neįrašyta. Patikrink planą, tada pakeisk į false.\n`);
  }

  await client.end();
}

main().catch((e) => { console.error("❌ Klaida:", e.message); process.exit(1); });