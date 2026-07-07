# PILK — projekto būsena (atnaujinta 2026-07-06)

## Kas yra PILK
Kuro kainų signalizavimo appsas Lietuvai. Pagrindinė funkcija: vartotojas nustato tikslinę kainą + vietą + spindulį, gauna pranešimą (Telegram), kai netoliese esanti degalinė nukrenta iki tos kainos. Pajamos: affiliate + B2B duomenų analitika, NE prenumeratos.

## Duomenys — BAIGTA, 753/753 (100%) tiksliai
- Šaltinis: LEA (Lietuvos energetikos agentūra) kasdienis CSV, rankiniu būdu atsisiunčiamas iš ena.lt (~14:00)
- Geokodavimas: OSM + Lietuvos oficialus adresų registras (VĮ Registrų centras, data.gov.lt atviri duomenys) + rankinė vartotojo patikra/tempimas žemėlapyje
- Visos 753 degalinės turi tikslią (building-level) koordinatę, vartotojo asmeniškai patikrintą
- Duomenų bazė: Supabase (PostgreSQL + PostGIS), pilnai importuota nuo nulio su galutiniais duomenimis

## Stack
- Duomenų bazė: Supabase (Session Pooler: aws-0-eu-west-1.pooler.supabase.com)
- Geokodavimas: `geocode-pipeline.js` (OSM-based, dar NEATNAUJINTAS su registro metodu — TODO)
- Frontend prototipai: HTML/JS su Leaflet/CARTO (QA) ir planuojamas sąrašo/PWA dizainas produktui
- Pranešimai: Telegram botas (NE web push — ES/DMA reguliavimas 2024m. išjungė PWA push iPhone Europoje)
- Navigacija: tekstinės (ne koordinačių) nuorodos į Google Maps/Waze — Google/Waze patys geokoduoja pagal pavadinimą+adresą, mums nereikia idealaus tikslumo tam

## Svarbūs sprendimai / apribojimai
- Google Geocoding API NEGALIMA naudoti masiniam/nuolatiniam duomenų saugojimui (Google ToS draudžia batch geocoding + permanent storage ne Google žemėlapyje). Vietoj to naudojame atvirus OSM + valstybinio registro duomenis (ODbL licencija, laisvai naudojama)
- Google Place ID SAUGOTI GALIMA (Google tai skatina), naudojama kaip papildomas navigacijos patikslinimas
- Native mobili appsa (React Native/Expo) apsvarstyta, bet atidėta — PWA + Telegram pakankamai geras MVP, native vertėtų tik jei produktas realiai augtų

## Failai (pilk aplanke)
- `stations-with-placeid.json`, `stations-slim.json`, `cities.json` — galutiniai duomenys
- `schema.sql` — DB struktūra (5 lentelės: municipalities, stations, station_prices, alerts, notifications_log)
- `import-to-supabase.js` — pilnas importas (su CLEAR_EXISTING jungikliu)
- `sync-corrections-to-db.js` — dalinis atnaujinimas
- `daily-update.js` + `geocode-pipeline.js` — kasdienis LEA atnaujinimas naujoms degalinėms
- `audit-locations.js` — duomenų kokybės patikra (atstumas + susidūrimai)
- `get-place-ids.js`, `osm-fuel-inspect.js`, `osm-places-inspect.js` — pagalbiniai duomenų gavimo scriptai

## Kas toliau (neatlikta)
1. **`geocode-pipeline.js` atnaujinimas** — dabar naudoja senesnį OSM metodą naujoms degalinėms, reikėtų perjungti į registro metodą (adr_gyvenamosios_vietoves.csv, adr_gatves.csv, adr_stat_lr.csv), kad naujos degalinės gautų tokią pat 100% kokybę
2. Telegram botas pranešimams
3. Vartotojų prisijungimas (Supabase Auth)
4. Produkto frontend (sąrašo/PWA dizainas, be žemėlapio — žemėlapis buvo tik QA įrankis)
5. Laiškas LEA dėl stabilesnės duomenų prieigos (dabartinis SharePoint nuorodų metodas nepatogus automatizacijai)
