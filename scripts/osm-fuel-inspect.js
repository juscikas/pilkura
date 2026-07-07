// osm-fuel-inspect.js
// Paima VISAS Lietuvos degalines iš OpenStreetMap (Overpass API)
// ir parodo: kiek jų, kiek turi tinklo pavadinimą, kiek turi adresą.
// Iš to spręsim ar galim sujungti su LEA kainom.
//
// PALEIDIMAS:  node osm-fuel-inspect.js
// (jokio API rakto nereikia)

const fs = require("fs");

const QUERY = `
[out:json][timeout:90];
area["ISO3166-1"="LT"]->.lt;
(
  node["amenity"="fuel"](area.lt);
  way["amenity"="fuel"](area.lt);
);
out center tags;
`;

async function main() {
  console.log("🌍  Kraunam Lietuvos degalines iš OpenStreetMap...\n");

  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Accept": "application/json",
      "User-Agent": "PilkApp/0.1 (kuro kainu projektas)",
    },
    body: "data=" + encodeURIComponent(QUERY),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();

  const els = json.elements || [];
  const stations = els.map((e) => {
    const lat = e.lat ?? e.center?.lat;
    const lng = e.lon ?? e.center?.lon;
    const t = e.tags || {};
    return {
      lat, lng,
      name: t.name || null,
      brand: t.brand || t.operator || null,
      street: t["addr:street"] || null,
      house: t["addr:housenumber"] || null,
      city: t["addr:city"] || null,
    };
  }).filter((s) => s.lat && s.lng);

  const withBrand = stations.filter((s) => s.brand || s.name).length;
  const withStreet = stations.filter((s) => s.street).length;
  const withHouse = stations.filter((s) => s.street && s.house).length;

  console.log("=== REZULTATAS ===");
  console.log("Iš viso degalinių OSM:", stations.length);
  console.log("Turi tinklą/pavadinimą:", withBrand, `(${(withBrand/stations.length*100).toFixed(0)}%)`);
  console.log("Turi gatvę:", withStreet, `(${(withStreet/stations.length*100).toFixed(0)}%)`);
  console.log("Turi gatvę + namo nr.:", withHouse, `(${(withHouse/stations.length*100).toFixed(0)}%)`);

  // populiariausi tinklai OSM'e
  const brands = {};
  for (const s of stations) { const b = s.brand || s.name; if (b) brands[b] = (brands[b]||0)+1; }
  console.log("\nTOP tinklai OSM'e:");
  Object.entries(brands).sort((a,b)=>b[1]-a[1]).slice(0,12)
    .forEach(([b,c])=>console.log(`   ${c}\t${b}`));

  console.log("\nPavyzdžiai:");
  stations.slice(0, 5).forEach((s) =>
    console.log(`   ${s.brand||s.name||"?"} | ${s.street||"-"} ${s.house||""} | ${s.lat.toFixed(4)},${s.lng.toFixed(4)}`)
  );

  fs.writeFileSync("osm-fuel.json", JSON.stringify(stations, null, 2), "utf-8");
  console.log(`\n💾  Išsaugota osm-fuel.json (${stations.length} degalinių)`);
  console.log("\n✅ Atsiųsk man visą šitą išvestį.\n");
}
main().catch((e) => console.error("❌ Klaida:", e.message));