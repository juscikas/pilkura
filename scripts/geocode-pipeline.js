// geocode-pipeline.js
// VIENAS, PATIKIMAS geokodavimo modulis naujoms degalinėms.
// Sujungia visas strategijas, kurias ištobulinome per duomenų valymą:
//   1. Tiksli gatvė (apribota atstumu nuo savivaldybės — apsauga nuo
//      to paties gatvės pavadinimo kitame mieste, kaip įvyko su Jozita/Šiauliais)
//   2. Kaimo/miestelio pavadinimo atpažinimas (kilmininkas -> vardininkas)
//   3. Gatvės paieška TAME kaime (siauras spindulys)
//   4. To paties tinklo degalinė netoliese (net jei OSM įraše nėra adreso)
//   5. Savivaldybės centras (paskutinė atsarga)
//
// Naudojimas (iš kito scripto):
//   const { geocodeStation } = require('./geocode-pipeline.js');
//   const result = geocodeStation(company, address, muniCentroid, osmFuel, osmPlaces);
//   // result = { lat, lng, quality }  — quality: exact | village | municipality

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371, toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function expandStreet(s) {
  return (s || "").replace(/\bg\./g, "gatvė").replace(/\bpl\./g, "plentas")
    .replace(/\bpr\./g, "prospektas").replace(/\bal\./g, "alėja");
}
function normStreet(s) { return expandStreet(s).toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim(); }
function normHouse(h) { return (h || "").toLowerCase().replace(/\s/g, ""); }
function houseNum(h) { const m = (h || "").match(/\d+/); return m ? m[0] : ""; }
function normBrand(b) {
  return (b || "").toLowerCase().replace(/uab|„|”|"|»|«|lietuva|degalinė/g, "")
    .replace(/[^a-ząčęėįšųūž ]/g, " ").replace(/\s+/g, " ").trim();
}

function leaStreetHouse(address) {
  const noPostal = address.replace(/,?\s*\b\d{5}\b/g, "");
  for (const seg of noPostal.split(",").map((s) => s.trim())) {
    const m = seg.match(/^(.*\b(?:g|pl|pr|al)\.)\s*(\d+\w*)?$/);
    if (m) return { street: normStreet(m[1]), house: normHouse(m[2] || "") };
  }
  return null;
}

// kaimo/miestelio pavadinimo ištraukimas + kilmininko->vardininko kandidatai
function extractSettlement(address) {
  const first = address.split(",")[0].trim();
  const m = first.match(/^(.*?)\s+k\.?$/i);
  return m ? m[1] : first;
}
function nominativeCandidates(raw) {
  const c = new Set([raw]);
  if (/ių$/i.test(raw)) { const b = raw.replace(/ių$/i, ""); c.add(b + "iai"); c.add(b + "os"); c.add(b + "ės"); c.add(b + "ai"); }
  else if (/io$/i.test(raw)) { const b = raw.replace(/io$/i, ""); c.add(b + "is"); c.add(b + "ys"); }
  else if (/o$/i.test(raw)) { const b = raw.replace(/o$/i, ""); c.add(b + "as"); c.add(b + "a"); c.add(b + "is"); }
  else if (/ės$/i.test(raw)) c.add(raw.replace(/ės$/i, "ė"));
  else if (/os$/i.test(raw)) c.add(raw.replace(/os$/i, "a"));
  else if (/ų$/i.test(raw)) { const b = raw.replace(/ų$/i, ""); c.add(b + "os"); c.add(b + "a"); }
  return [...c];
}

const SAFE_RADIUS = 60; // km — apsauga nuo tos pačios gatvės kitame mieste
const TYPE_RANK = { city: 4, town: 3, village: 2, hamlet: 1 };

/**
 * @param {string} company - degalinės tinklas/įmonė
 * @param {string} address - LEA adresas
 * @param {{lat:number,lng:number}} muniCentroid - savivaldybės atskaitos taškas (iš municipalities lentelės)
 * @param {Array} osmFuel - osm-fuel.json turinys
 * @param {Array} osmPlaces - osm-places.json turinys
 * @returns {{lat:number,lng:number,quality:'exact'|'village'|'municipality'}}
 */
function geocodeStation(company, address, muniCentroid, osmFuel, osmPlaces) {
  const sh = leaStreetHouse(address);
  const bn = normBrand(company);

  // --- 1) Tiksli gatvė, apribota atstumu nuo savivaldybės ---
  if (sh) {
    const candidates = osmFuel.filter((o) => {
      if (!o.street) return false;
      const matchStreet = normStreet(o.street) === sh.street;
      if (!matchStreet) return false;
      return haversine(muniCentroid.lat, muniCentroid.lng, o.lat, o.lng) < SAFE_RADIUS;
    });
    // pirmenybė tikslų namo nr. atitikimui
    const exact = candidates.find((o) => normHouse(o.house) === sh.house);
    const byNum = candidates.find((o) => houseNum(o.house) === houseNum(sh.house));
    const chosen = exact || byNum || (candidates.length === 1 ? candidates[0] : null);
    if (chosen) return { lat: chosen.lat, lng: chosen.lng, quality: "exact" };
  }

  // --- 2) Kaimo/miestelio pavadinimas ---
  const settlementRaw = extractSettlement(address);
  const cands = nominativeCandidates(settlementRaw);
  let villagePoint = null;
  for (const cand of cands) {
    const matches = osmPlaces.filter((p) => p.name.toLowerCase() === cand.toLowerCase());
    for (const p of matches) {
      const d = haversine(muniCentroid.lat, muniCentroid.lng, p.lat, p.lng);
      if (d < SAFE_RADIUS) {
        if (!villagePoint) { villagePoint = { ...p, dist: d }; continue; }
        // Labai dažni pavadinimai (pvz. "Kairiai" kartojasi 8 kartus Lietuvoje)
        // gali turėti kelis įrašus netoliese — pirmenybė didesniam tipui (town > village).
        const closeby = haversine(villagePoint.lat, villagePoint.lng, p.lat, p.lng) < 10;
        const better = closeby
          ? (TYPE_RANK[p.type] || 0) > (TYPE_RANK[villagePoint.type] || 0)
          : d < villagePoint.dist;
        if (better) villagePoint = { ...p, dist: d };
      }
    }
  }

  if (villagePoint) {
    // --- 2a) gatvė TAME kaime (siauras 12km spindulys) ---
    if (sh) {
      const nearby = osmFuel.filter(
        (o) => o.street && normStreet(o.street) === sh.street && haversine(villagePoint.lat, villagePoint.lng, o.lat, o.lng) < 12
      );
      if (nearby.length) {
        nearby.sort((a, b) => haversine(villagePoint.lat, villagePoint.lng, a.lat, a.lng) - haversine(villagePoint.lat, villagePoint.lng, b.lat, b.lng));
        return { lat: nearby[0].lat, lng: nearby[0].lng, quality: "exact" };
      }
    }
    // --- 2b) tas pats tinklas netoli kaimo (6km) ---
    if (bn) {
      const brandNearby = osmFuel.filter((o) => {
        const ob = normBrand(o.brand || o.name);
        if (!ob) return false;
        return (ob === bn || ob.includes(bn) || bn.includes(ob)) && haversine(villagePoint.lat, villagePoint.lng, o.lat, o.lng) < 6;
      });
      if (brandNearby.length) {
        brandNearby.sort((a, b) => haversine(villagePoint.lat, villagePoint.lng, a.lat, a.lng) - haversine(villagePoint.lat, villagePoint.lng, b.lat, b.lng));
        return { lat: brandNearby[0].lat, lng: brandNearby[0].lng, quality: "exact" };
      }
    }
    return { lat: villagePoint.lat, lng: villagePoint.lng, quality: "village" };
  }

  // --- 3) tas pats tinklas netoli savivaldybės centro (6km) ---
  if (bn) {
    const brandNearby = osmFuel.filter((o) => {
      const ob = normBrand(o.brand || o.name);
      if (!ob) return false;
      return (ob === bn || ob.includes(bn) || bn.includes(ob)) && haversine(muniCentroid.lat, muniCentroid.lng, o.lat, o.lng) < 6;
    });
    if (brandNearby.length) {
      brandNearby.sort((a, b) => haversine(muniCentroid.lat, muniCentroid.lng, a.lat, a.lng) - haversine(muniCentroid.lat, muniCentroid.lng, b.lat, b.lng));
      return { lat: brandNearby[0].lat, lng: brandNearby[0].lng, quality: "exact" };
    }
  }

  // --- 4) atsarga: savivaldybės centras ---
  return { lat: muniCentroid.lat, lng: muniCentroid.lng, quality: "municipality" };
}

module.exports = { geocodeStation, haversine, normBrand };