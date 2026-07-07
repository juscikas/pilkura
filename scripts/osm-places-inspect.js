// osm-places-inspect.js
// Paima VISAS Lietuvos gyvenviečių (kaimų, miestelių, miestų) vietas iš OSM,
// kad galėtume tiksliau geokoduoti degalines, kurių adreso nepavyko
// tiesiogiai susieti su OSM degaline (t.y. tas ~97, kurios liko
// "municipality" kokybės ir "pasiskolino" atsitiktinį kaimyninį tašką).
//
// PALEIDIMAS: node osm-places-inspect.js  (jokio rakto nereikia)

const fs = require("fs");

const QUERY = `
[out:json][timeout:120];
area["ISO3166-1"="LT"]->.lt;
(
  node["place"~"^(city|town|village|hamlet)$"](area.lt);
);
out body;
`;

async function main() {
  console.log("🌍  Kraunam Lietuvos gyvenvietes iš OpenStreetMap...\n");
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
  const places = (json.elements || [])
    .filter((e) => e.lat && e.lon && e.tags && e.tags.name)
    .map((e) => ({ name: e.tags.name, lat: e.lat, lng: e.lon, type: e.tags.place }));

  console.log("Rasta gyvenviečių:", places.length);
  console.log("Pavyzdžiai:", places.slice(0, 5));

  fs.writeFileSync("osm-places.json", JSON.stringify(places), "utf-8");
  console.log("\n💾  Išsaugota osm-places.json");
  console.log("✅ Atsiųsk man šitą failą.\n");
}
main().catch((e) => console.error("❌ Klaida:", e.message));