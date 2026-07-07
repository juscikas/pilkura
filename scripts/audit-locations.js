// audit-locations.js
// Surūšiuoja visas degalines pagal vietos patikimumo riziką, kad žinotum
// KURIAS verta patikrinti akimis žemėlapyje, o ne tikrintum visas 753.
//
// Neieško "šis konkretus taškas neteisingas" (to algoritmas patikimai
// nepasakys) — bet parodo, KUR rizika didžiausia, sutvarkytą pagal
// svarbą. Paleisk periodiškai (pvz. kartą per mėnesį) arba po didesnio
// duomenų atnaujinimo.
//
// PALEIDIMAS: node audit-locations.js

const fs = require("fs");

function median(arr) { const a = [...arr].sort((x, y) => x - y); const n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; }
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371, toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const stations = JSON.parse(fs.readFileSync("stations-with-placeid.json", "utf-8"));

// savivaldybių medianos (atskaitos taškai) iš patikimiausių taškų
const byMuni = {};
for (const s of stations) {
  if (s.geoQuality === "exact" || s.geoQuality === "brand-area") {
    (byMuni[s.municipality] = byMuni[s.municipality] || []).push(s);
  }
}
const centroid = {};
for (const m in byMuni) {
  const p = byMuni[m];
  centroid[m] = { lat: median(p.map((x) => x.lat)), lng: median(p.map((x) => x.lng)) };
}

// --- 🔴 DIDELĖ RIZIKA: toli nuo savo savivaldybės (tarpmiestinio masto klaida) ---
const highRisk = [];
for (const s of stations) {
  const c = centroid[s.municipality];
  if (!c) continue;
  const d = haversine(s.lat, s.lng, c.lat, c.lng);
  if (d > 70) highRisk.push({ ...s, distKm: Math.round(d) });
}

// --- 🟡 VIDUTINĖ RIZIKA: apytikslė kokybė (village / municipality / brand-area) ---
const mediumRisk = stations.filter((s) => s.geoQuality === "village" || s.geoQuality === "municipality" || s.geoQuality === "brand-area");

console.log("=== AUDITO ATASKAITA ===\n");

// --- 🟠 KOORDINAČIŲ SUSIDŪRIMAI: skirtingos kompanijos, identiškas taškas ---
// (kaip Vlantana/Pynauja atvejis — dvi realios, skirtingos degalinės
// klaidingai priskirtos tam pačiam OSM taškui)
const byCoord = {};
for (const s of stations) {
  const key = s.lat.toFixed(6) + "," + s.lng.toFixed(6);
  (byCoord[key] = byCoord[key] || []).push(s);
}
const collisions = Object.entries(byCoord).filter(([k, list]) => {
  const companies = new Set(list.map((x) => x.company));
  if (companies.size <= 1) return false;
  // "village"/"municipality" susidūrimai tarp KELIŲ tos pačios srities
  // degalinių yra NORMALU (visos apytikslės, natūraliai sutampa).
  // Įtartina TIK jei bent viena iš jų tvirtina "exact" arba "brand-area".
  return list.some((x) => x.geoQuality === "exact" || x.geoQuality === "brand-area");
});

console.log(`🟠 Koordinačių susidūrimai (skirtingos kompanijos, tas pats taškas, bent viena "exact"/"brand-area"): ${collisions.length}\n`);
if (collisions.length) {
  collisions.forEach(([coord, list]) => {
    console.log(`  Taškas ${coord}:`);
    list.forEach((s) => console.log(`    [${s.geoQuality}] ${s.company} | ${s.address}`));
  });
  console.log();
}


console.log(`Iš viso degalinių: ${stations.length}`);
console.log(`🔴 Didelė rizika (>70km nuo savo savivaldybės): ${highRisk.length}`);
console.log(`🟡 Vidutinė rizika (apytikslė kokybė): ${mediumRisk.length}`);
console.log(`🟢 Tiksli kokybė (exact): ${stations.length - highRisk.length - mediumRisk.length}\n`);

if (highRisk.length) {
  console.log("🔴 DIDELĖ RIZIKA — patikrink pirmiausia:");
  highRisk.forEach((s) => console.log(`   ${s.distKm}km | ${s.company} | ${s.address} | ${s.geoQuality}`));
  console.log();
}

console.log("🟡 VIDUTINĖ RIZIKA — verta peržvelgti žemėlapyje (surūšiuota pagal savivaldybę):");
const byM = {};
mediumRisk.forEach((s) => (byM[s.municipality] = byM[s.municipality] || []).push(s));
for (const m in byM) {
  console.log(`\n  ${m}:`);
  byM[m].forEach((s) => console.log(`    [${s.geoQuality}] ${s.company} | ${s.address} | ${s.lat.toFixed(4)},${s.lng.toFixed(4)}`));
}

// išsaugom ir kaip JSON, kad galėtum patogiai atsidaryti sąrašą
fs.writeFileSync("audit-report.json", JSON.stringify({ highRisk, mediumRisk }, null, 2));
console.log("\n💾  Išsaugota audit-report.json — patogu peržiūrėti struktūrizuotai.\n");