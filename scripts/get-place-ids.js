// get-place-ids.js
// Gauna Google Place ID kiekvienai degalinei (reikalinga tiksliems
// "Atidaryti Google Maps" / navigacijos mygtukams).
//
// SAUGUMO STABDŽIAI (svarbu perskaityti):
//   • HARD_LIMIT – niekada nesiųs daugiau užklausų nei nustatyta žemiau,
//     net jei sąrašas didesnis ar kilpoje klaida.
//   • Prašo TIK "places.id" lauką (Essentials tarifas, 10 000 nemokamai/mėn.)
//   • Cache – kartą gautas ID niekada neprašomas iš naujo.
//   • DRY_RUN=true pirmam paleidimui – parodo planą, NESIUNČIA nė vienos
//     tikros apmokamos užklausos.
//
// PARUOŠIMAS:
//   1) Žemiau įrašyk savo API raktą (API_KEY).
//   2) Pirmą kartą palik DRY_RUN = true ir paleisk – pažiūrėk planą.
//   3) Kai įsitikinsi, kad viskas gerai, pakeisk DRY_RUN = false ir paleisk tikrai.
//
// PALEIDIMAS:
//   node get-place-ids.js

require("dotenv").config();

const fs = require("fs");

const API_KEY = process.env.GOOGLE_PLACES_API_KEY;

// ⚠️ SAUGUMO RIBA: niekada nedaro daugiau užklausų nei šitas skaičius.
// Turim 753 degalines, tad 800 duoda nedidelį atsargos rezervą.
const HARD_LIMIT = 800;

// Pirmą kartą PALIK true – parodys planą, nieko nesiųs Google'ui.
const DRY_RUN = false;

const IN_FILE = "stations-geocoded.json"; // turi lat/lng iš ankstesnio žingsnio
const CACHE_FILE = "place-id-cache.json";
const OUT_FILE = "stations-with-placeid.json";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Išvalom įmonės pavadinimą nuo juridinių priedėlių, kad liktų
// tik prekės ženklas, kokį žmonės mato ant iškabos (pvz. "Neste", "Viada").
function cleanCompany(name) {
  return name
    .replace(/^UAB\s+/i, "")
    .replace(/^AB\s+/i, "")
    .replace(/^VĮ\s+/i, "")
    .replace(/^IĮ\s+/i, "")
    .replace(/\s+Lietuva$/i, "")
    .replace(/["„”]/g, "")
    .trim();
}

// Numetam seniūniją ("X sen.") ir pašto kodą — jie tik trukdo paieškai.
function cleanAddress(address) {
  return address
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && !/\bsen\.$/i.test(s) && !/^\d{5}$/.test(s))
    .join(", ");
}

let cache = {};
if (fs.existsSync(CACHE_FILE)) {
  cache = JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
  console.log(`📂  Cache: ${Object.keys(cache).length} jau turim Place ID`);
}

// Text Search (New) – ieškome pagal tinklo pavadinimą + adresą,
// prašome TIK places.id lauko (pigiausias, Essentials tarifas).
async function findPlaceId(query) {
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": API_KEY,
      "X-Goog-FieldMask": "places.id", // ⚠️ TIK ID – pigiausias variantas
    },
    body: JSON.stringify({ textQuery: query, regionCode: "LT" }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  if (!data.places || data.places.length === 0) return null;
  return data.places[0].id;
}

async function main() {
  const stations = JSON.parse(fs.readFileSync(IN_FILE, "utf-8"));

  // Kiek reikia realiai prašyti (be cache)
  const toFetch = stations.filter((s) => !cache[s.address]);

  console.log(`\n=== PLANAS ===`);
  console.log(`Iš viso degalinių: ${stations.length}`);
  console.log(`Jau cache: ${stations.length - toFetch.length}`);
  console.log(`Reikės naujų užklausų: ${toFetch.length}`);
  console.log(`Saugumo riba (HARD_LIMIT): ${HARD_LIMIT}`);

  if (toFetch.length > HARD_LIMIT) {
    console.log(
      `\n🛑  STOP: reikėtų ${toFetch.length} užklausų, bet riba yra ${HARD_LIMIT}.`
    );
    console.log(`   Tai apsauga nuo netikėtai didelio kiekio. Padidink HARD_LIMIT rankomis, jei tikrai to nori.\n`);
    return;
  }

  if (DRY_RUN) {
    console.log(`\n🧪  DRY_RUN = true — NIEKAS nebus siunčiama Google'ui.`);
    console.log(`   Pavyzdinės užklausos, kurios būtų siunčiamos:\n`);
    toFetch.slice(0, 5).forEach((s) => {
      const q = `${cleanCompany(s.company)} ${cleanAddress(s.address)}, Lietuva`;
      console.log(`   • "${q}"`);
    });
    console.log(`\n   ...ir dar ${Math.max(0, toFetch.length - 5)} panašių.`);
    console.log(`\n   Kai viskas atrodo gerai, pakeisk DRY_RUN = false ir paleisk vėl.\n`);
    return;
  }

  console.log(`\n🚀  Tikras paleidimas. Siunčiu užklausas Google Places API...\n`);

  let done = 0, found = 0, notFound = 0, errors = 0;

  for (const s of stations) {
    if (cache[s.address]) continue; // jau turim

    if (done >= HARD_LIMIT) {
      console.log(`\n🛑  Pasiekta saugumo riba (${HARD_LIMIT}). Stabdau.`);
      break;
    }

    const query = `${cleanCompany(s.company)} ${cleanAddress(s.address)}, Lietuva`;
    try {
      const placeId = await findPlaceId(query);
      cache[s.address] = placeId || "NOT_FOUND";
      if (placeId) found++; else notFound++;
    } catch (e) {
      console.warn(`   ⚠️  Klaida (${s.address}): ${e.message}`);
      errors++;
      // esminių klaidų atveju (pvz. blogas raktas) - stabdom iškart, kad nešvaistytume kvotos
      if (errors >= 5) {
        console.log("\n🛑  Per daug klaidų iš eilės — stabdau, kad neišnaudotume kvotos veltui.");
        break;
      }
    }

    done++;
    // saugom cache KIEKVIENĄ kartą — jei nutrūktų, neprarandam progreso
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), "utf-8");

    if (done % 50 === 0) console.log(`   ${done}/${toFetch.length} apdorota...`);
    await sleep(150); // švelnus pristabdymas tarp užklausų
  }

  // sujungiam į galutinį failą
  for (const s of stations) {
    const pid = cache[s.address];
    s.placeId = pid && pid !== "NOT_FOUND" ? pid : null;
  }
  fs.writeFileSync(OUT_FILE, JSON.stringify(stations, null, 2), "utf-8");

  console.log(`\n✅  Baigta!`);
  console.log(`   Rasta Place ID: ${found}`);
  console.log(`   Nerasta: ${notFound}`);
  console.log(`   Klaidų: ${errors}`);
  console.log(`   -> ${OUT_FILE}\n`);
}

main().catch((e) => {
  console.error("❌ Klaida:", e);
  process.exit(1);
});