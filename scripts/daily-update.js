// daily-update.js
// KASDIENIS ATNAUJINIMAS (pusiau automatinis).
//
// Tavo dalis: kasdien nueini į ena.lt ir atsisiunčiu naujausią CSV.
// Šito scripto dalis: viskas kita — parsina, palygina su duomenų baze,
// atnaujina kainas esamoms degalinėms, o naujas — geokoduoja ir prideda.
//
// PARUOŠIMAS (vieną kartą):
//   npm install pg dotenv
//   Nukopijuok .env.example -> .env, įrašyk tikras reikšmes.
//   Tame pačiame aplanke turi būti: osm-fuel.json (iš anksčiau)
//
// PALEIDIMAS (kiekvieną dieną, po atsisiuntimo):
//   node daily-update.js DK-2026-07-04_Degalų_kainos_.csv
//
// Pirmą kartą palik DRY_RUN = true, kad pamatytum planą be jokių
// pakeitimų duomenų bazėje ar Google Places sąskaitoje.

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

// ---------- NUSTATYMAI ----------
// SVARBU: slaptažodžiai/raktai NIEKADA nerašomi tiesiai čia — visada
// per .env failą (žr. .env.example), kad netyčia nepatektų į git.
const CONNECTION_STRING = process.env.DATABASE_URL;
const GOOGLE_API_KEY = process.env.GOOGLE_PLACES_API_KEY;

if (!CONNECTION_STRING) {
  console.error("❌  DATABASE_URL nenustatytas .env faile.");
  process.exit(1);
}
if (!GOOGLE_API_KEY) {
  console.error("❌  GOOGLE_PLACES_API_KEY nenustatytas .env faile.");
  process.exit(1);
}

const DRY_RUN = true;              // ← pirmą kartą palik true
const MAX_NEW_STATIONS = 20;       // saugumo riba naujoms degalinėms per paleidimą

const OSM_FILE = path.join(__dirname, "..", "data", "osm-fuel.json");

// ================================================================
// 1) CSV PARSINIMAS (ta pati logika kaip parse-lea.js)
// ================================================================
const FUEL_MAP = { "Dyzelinas": "diesel", "95 benzinas": "petrol95", "SND": "lpg" };

function parseLeaCsv(path) {
  const raw = fs.readFileSync(path, "utf-8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/);
  const headerIdx = lines.findIndex((l) => l.startsWith("Įmonė;"));
  if (headerIdx === -1) throw new Error("Nerasta antraštės eilutė – ar tikrai LEA failas?");
  const dataLines = lines.slice(headerIdx + 1).filter((l) => l.trim() !== "");

  const stations = new Map();
  let fileDate = null;

  for (const line of dataLines) {
    const cols = line.split(";");
    const [company, municipality, address, fuelType, priceStr, date] = cols.map((c) => (c || "").trim());
    if (!company || !address || !fuelType) continue;
    const fuelKey = FUEL_MAP[fuelType];
    if (!fuelKey) continue;
    const price = parseFloat(priceStr.replace(",", "."));
    if (isNaN(price) || price <= 0) continue;
    if (!fileDate) fileDate = date;

    const key = `${company}|${address}`;
    if (!stations.has(key)) {
      stations.set(key, { company, municipality, address, prices: {}, date });
    }
    stations.get(key).prices[fuelKey] = price;
  }
  return { stations: [...stations.values()], fileDate };
}

// ================================================================
// 2) GEOKODAVIMAS NAUJOMS DEGALINĖMS (prieš OSM, su savivaldybės atsarga)
// ================================================================
function expandStreet(s) {
  return (s || "").replace(/\bg\./g, "gatvė").replace(/\bpl\./g, "plentas")
    .replace(/\bpr\./g, "prospektas").replace(/\bal\./g, "alėja");
}
function normStreet(s) { return expandStreet(s).toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim(); }
function normHouse(h) { return (h || "").toLowerCase().replace(/\s/g, ""); }
function houseNum(h) { const m = (h || "").match(/\d+/); return m ? m[0] : ""; }

function leaStreetHouse(address) {
  const noPostal = address.replace(/,?\s*\b\d{5}\b/g, "");
  for (const seg of noPostal.split(",").map((s) => s.trim())) {
    const m = seg.match(/^(.*\b(?:g|pl|pr|al)\.)\s*(\d+\w*)?$/);
    if (m) return { street: normStreet(m[1]), house: normHouse(m[2] || "") };
  }
  return null;
}

function buildOsmIndex(osm) {
  const byStreetHouse = {}, byStreetNum = {}, byStreet = {};
  for (const o of osm) {
    if (!o.street) continue;
    const st = normStreet(o.street);
    byStreetHouse[st + "|" + normHouse(o.house)] = o;
    byStreetNum[st + "|" + houseNum(o.house)] = o;
    (byStreet[st] = byStreet[st] || []).push(o);
  }
  return { byStreetHouse, byStreetNum, byStreet };
}

// Bando rasti tikslią vietą per OSM; jei nepavyksta, grąžina null
// (tada naudosim savivaldybės centrą kaip atsargą).
function geocodeNewStation(address, osmIndex) {
  const sh = leaStreetHouse(address);
  if (!sh) return null;
  let o = osmIndex.byStreetHouse[sh.street + "|" + sh.house] || osmIndex.byStreetNum[sh.street + "|" + houseNum(sh.house)];
  if (!o && osmIndex.byStreet[sh.street] && osmIndex.byStreet[sh.street].length === 1) o = osmIndex.byStreet[sh.street][0];
  if (o) return { lat: o.lat, lng: o.lng, quality: "exact" };
  return null;
}

// ================================================================
// 3) GOOGLE PLACE ID NAUJAI DEGALINEI
// ================================================================
function cleanCompany(name) {
  return name.replace(/^UAB\s+/i, "").replace(/^AB\s+/i, "").replace(/^VĮ\s+/i, "")
    .replace(/^IĮ\s+/i, "").replace(/\s+Lietuva$/i, "").replace(/["„”]/g, "").trim();
}
function cleanAddress(address) {
  return address.split(",").map((s) => s.trim())
    .filter((s) => s && !/\bsen\.$/i.test(s) && !/^\d{5}$/.test(s)).join(", ");
}
async function findPlaceId(company, address) {
  const query = `${cleanCompany(company)} ${cleanAddress(address)}, Lietuva`;
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": GOOGLE_API_KEY,
      "X-Goog-FieldMask": "places.id",
    },
    body: JSON.stringify({ textQuery: query, regionCode: "LT" }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.places && data.places.length ? data.places[0].id : null;
}

// ================================================================
// MAIN
// ================================================================
async function main() {
  const csvFile = process.argv[2];
  if (!csvFile) {
    console.error("❌  Nurodyk CSV failą: node daily-update.js failas.csv");
    process.exit(1);
  }
  if (!fs.existsSync(OSM_FILE)) {
    console.error(`❌  Trūksta ${OSM_FILE} — jis reikalingas naujų degalinių geokodavimui.`);
    process.exit(1);
  }

  console.log(`\n📄  Skaitau ${csvFile}...`);
  const { stations, fileDate } = parseLeaCsv(csvFile);
  console.log(`   Rasta ${stations.length} degalinių, duomenų data: ${fileDate}\n`);

  const osm = JSON.parse(fs.readFileSync(OSM_FILE, "utf-8"));
  const osmIndex = buildOsmIndex(osm);

  const client = new Client({ connectionString: CONNECTION_STRING });
  await client.connect();
  console.log("✅  Prisijungta prie Supabase\n");

  let updatedCount = 0, newCount = 0, priceRows = 0, skippedNew = 0, processed = 0;

  for (const s of stations) {
    processed++;
    if (processed % 100 === 0) console.log(`   ...tikrinta ${processed}/${stations.length}`);

    const existing = await client.query(
      `select id from stations where company = $1 and address = $2 limit 1`,
      [s.company, s.address]
    );

    let stationId;

    if (existing.rows.length) {
      stationId = existing.rows[0].id;
      updatedCount++;
    } else {
      if (newCount >= MAX_NEW_STATIONS) { skippedNew++; continue; }

      const geo = geocodeNewStation(s.address, osmIndex);
      let lat, lng, quality;
      if (geo) {
        lat = geo.lat; lng = geo.lng; quality = geo.quality;
      } else {
        const muniRes = await client.query(
          `select ST_Y(location::geometry) as lat, ST_X(location::geometry) as lng
           from municipalities where name = $1 limit 1`,
          [s.municipality]
        );
        if (!muniRes.rows.length) { console.warn(`   ⚠️  Nežinoma savivaldybė "${s.municipality}", praleidžiu ${s.address}`); continue; }
        lat = muniRes.rows[0].lat; lng = muniRes.rows[0].lng; quality = "municipality";
      }

      console.log(`   🆕  Nauja degalinė: ${s.company} | ${s.address}  [${quality}]`);

      if (DRY_RUN) { newCount++; continue; }

      const placeId = await findPlaceId(s.company, s.address);

      const ins = await client.query(
        `insert into stations (company, municipality, address, location, geo_quality, place_id)
         values ($1,$2,$3, ST_SetSRID(ST_MakePoint($4,$5),4326)::geography, $6,$7)
         returning id`,
        [s.company, s.municipality, s.address, lng, lat, quality, placeId]
      );
      stationId = ins.rows[0].id;
      newCount++;
    }

    if (DRY_RUN) continue;

    for (const [fuelType, price] of Object.entries(s.prices)) {
      await client.query(
        `insert into station_prices (station_id, fuel_type, price, source, reported_at)
         values ($1,$2,$3,'lea',$4)`,
        [stationId, fuelType, price, new Date(fileDate)]
      );
      priceRows++;
    }
  }

  console.log(`\n=== ${DRY_RUN ? "PLANO SANTRAUKA (DRY RUN)" : "REZULTATAS"} ===`);
  console.log(`Atnaujintos (jau buvusios) degalinės: ${updatedCount}`);
  console.log(`Naujos degalinės: ${newCount}`);
  if (skippedNew) console.log(`⚠️  Praleista naujų (viršyta ${MAX_NEW_STATIONS} riba): ${skippedNew}`);
  if (!DRY_RUN) console.log(`Įrašyta kainų eilučių: ${priceRows}`);
  if (DRY_RUN) console.log(`\n🧪  DRY_RUN = true — niekas neįrašyta į bazę. Pakeisk į false, kad vykdytum tikrai.\n`);

  await client.end();
}

main().catch((e) => { console.error("❌ Klaida:", e.message); process.exit(1); });