# pilKura – išmanioji degalų kainų rekomendavimo sistema

pilKura yra internetinė degalų kainų stebėjimo ir personalizuotų
degalinių rekomendacijų sistema, leidžianti naudotojams pasirinkti
tinkamiausią degalinę pagal kainą, geografinį atstumą ir duomenų
aktualumą.

Sistema naudoja Lietuvos energetikos agentūros (LEA) skelbiamus
degalų kainų duomenis, PostgreSQL duomenų bazę su PostGIS plėtiniu
ir Telegram pranešimų integraciją.

Viešoji sistemos versija: https://pilkura.lt

## Kursinio darbo kontekstas

Kursinio darbo metu tobulinama anksčiau sukurta pilKura sistema,
didžiausią dėmesį skiriant daugiakriteriam rekomendacijų algoritmui,
Multi-Tenancy architektūrai, naudotojų duomenų izoliacijai,
prieigos kontrolei ir programinės įrangos testavimui.

I etapo dokumentacija saugoma main šakoje, o kursinio
II etapo pakeitimai saugomi coursework, III etapo - coursework-stage-3 šakoje.

## Pagrindinis funkcionalumas

- Degalų kainų peržiūra.
- Pigiausių degalinių paieška.
- Naudotojų autentifikacija naudojant Magic Link.
- Personalizuotų degalų kainų stebėjimo taisyklių kūrimas.
- Degalų tipo, kainos, prekės ženklo ir paieškos spindulio pasirinkimas.
- Geografinė degalinių paieška naudojant PostGIS.
- Daugiakriteris degalinių rekomendavimas.
- Telegram paskyros susiejimas.
- Automatiniai pranešimai apie tinkamas degalines.
- Administracinis LEA kainų duomenų importavimas.
- Administratoriaus informavimas apie naujus LEA duomenis.
- Naudotojų duomenų izoliacija naudojant Row-Level Security.

## Naudojamos technologijos

| Technologija | Paskirtis |
| --- | --- |
| Next.js 16.4.6 | Internetinės sistemos karkasas |
| React 19.2.4 | Naudotojo sąsaja |
| TypeScript | Tipizuota programavimo kalba |
| Tailwind CSS | Naudotojo sąsajos stiliai |
| PostgreSQL | Reliacinė duomenų bazė |
| PostGIS | Geografiniai skaičiavimai |
| Supabase | Duomenų bazės ir autentifikacijos infrastruktūra |
| Supabase Auth | Naudotojų autentifikacija |
| Telegram Bot API | Pranešimų siuntimas |
| Node.js | Serverio ir pagalbinių skriptų vykdymas |
| Photon | Adresų geokodavimas |
| Vercel | Internetinės sistemos talpinimas |
| Git | Programinio kodo versijų kontrolė |

## Sistemos architektūra

Sistema realizuota naudojant Next.js App Router architektūrą.
Naudotojo sąsaja, serverio veiksmai ir API maršrutai yra
organizuojami viename projekte.

Duomenys saugomi PostgreSQL duomenų bazėje, o geografiniai
skaičiavimai atliekami naudojant PostGIS funkcijas.

Rekomendacijų algoritmas realizuotas kaip atskiras TypeScript
modulis, naudojamas keliuose sistemos komponentuose.

Naudotojų duomenų izoliacija užtikrinama duomenų bazės
Row-Level Security politikomis, prieigos privilegijomis
ir papildoma nuosavybės kontrole serverio lygmeniu.

## Rekomendacijų algoritmas

Sistema palaiko tris rekomendavimo režimus:

| Režimas | Aprašymas |
| --- | --- |
| cheapest | Parenkama pigiausia tinkama degalinė |
| closest | Parenkama artimiausia tinkama degalinė |
| best_match | Parenkama geriausiai kelis kriterijus atitinkanti degalinė |

Best match režime naudojami trys individualiai konfigūruojami kriterijai (numatytieji svoriai):

- Degalų kaina – 60 %.
- Atstumas iki degalinės – 30 %.
- Kainos duomenų aktualumas – 10 %.

Kainos ir atstumo reikšmės normalizuojamos naudojant
Min-Max normalizavimo metodą.

Kainos aktualumas vertinamas pagal duomenų amžių,
atsižvelgiant į maksimalų septynių dienų laikotarpį.

Algoritmas atmeta kandidatus, kurių:

- Kaina yra neigiama, lygi nuliui arba netinkama.
- Atstumas yra neigiamas arba netinkamas.
- Kainos atnaujinimo data nepateikta.
- Kainos atnaujinimo data netinkama.
- Kainos atnaujinimo data yra ateityje.
- Kainos duomenys senesni nei septynios dienos.

Rekomendacijų rezultatai algoritmo lygmeniu gali būti pateikiami
kartu su atskirų kriterijų ir bendro įverčio reikšmėmis.

Išsamus matematinis modelis aprašytas
[rekomendacijų algoritmo dokumentacijoje](docs/RECOMMENDATION.md).

## Multi-Tenancy architektūra

Sistema naudoja bendrą duomenų bazę keliems naudotojams.

Asmeniniai naudotojų duomenys atskiriami naudojant user_id
identifikatorių arba ryšį su naudotojui priklausančiu įrašu.

Naudotojų duomenų izoliacija realizuojama šiose lentelėse:

- alerts
- telegram_links
- notifications_log
- user_preferences

Degalinių, degalų kainų ir savivaldybių duomenys yra bendri
sistemos naudotojams.

Pagrindiniai prieigos kontrolės mechanizmai:

- Supabase Auth autentifikacija.
- PostgreSQL Row-Level Security.
- Naudotojo identifikavimas naudojant auth.uid().
- Apribotos duomenų bazės prieigos privilegijos.
- Papildoma įrašų nuosavybės kontrolė serverio lygmeniu.
- Apsaugotos rekomendacijų RPC funkcijos.
- CRON užklausų autentifikacija.
- Telegram webhook autentifikacija.
- Vienkartiniai Telegram paskyros susiejimo tokenai.

Išsamesnis architektūros aprašymas pateikiamas
[architektūros dokumentacijoje](docs/ARCHITECTURE.md).

## Projekto struktūra

```text
pilk/
├── db/
│   ├── schema.sql
│   ├── migrations/
│   └── tests/
├── docs/
├── notify/
│   └── notify-alerts.js
├── scripts/
│   └── test-http-security.ps1
├── telegram-bot/
├── public/
├── src/
│   ├── app/
│   │   ├── admin/
│   │   ├── alerts/
│   │   ├── api/
│   │   ├── auth/
│   │   └── login/
│   ├── lib/
│   │   ├── notifications/
│   │   ├── recommendation/
│   │   ├── security/
│   │   └── supabase/
│   └── proxy.ts
├── .env.local.example
├── package.json
├── tsconfig.json
└── README.md
```

## Sistemos paleidimas lokaliai

### Reikalavimai

- Node.js 24.
- npm.
- Git.
- Supabase projektas su paruošta PostgreSQL duomenų baze.
- PostGIS plėtinys.

Node.js 24 naudojamas dėl tiesioginio TypeScript modulių
vykdymo testuose ir bendro rekomendacijų modulio naudojimo
atskirame pranešimų skripte.

Kursinio darbo versija testuota naudojant Node.js 24.18.0.

### 1. Priklausomybių diegimas

```bash
npm ci
```

### 2. Aplinkos kintamųjų konfigūravimas

Jeigu .env.local failas dar nesukurtas, Windows PowerShell
aplinkoje vykdoma komanda:

```powershell
Copy-Item .env.local.example .env.local
```

Į .env.local failą įrašomos naudojamos infrastruktūros reikšmės.

| Kintamasis | Paskirtis |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Supabase projekto adresas |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Viešasis Supabase API raktas |
| DATABASE_URL | Serverio PostgreSQL prisijungimas |
| ADMIN_EMAIL | Administratoriaus el. pašto adresas |
| ADMIN_SECRET | Administracinio importavimo autentifikacija |
| TELEGRAM_BOT_TOKEN | Telegram boto autentifikacija |
| TELEGRAM_WEBHOOK_SECRET | Telegram webhook autentifikacija |
| CRON_SECRET | Periodinių užduočių autentifikacija |
| LEA_ADMIN_CHAT_ID | Administracinių pranešimų gavėjas |
| PHOTON_API_URL | Geokodavimo paslaugos adresas |
| PHOTON_API_KEY | Geokodavimo paslaugos API raktas |
| GOOGLE_PLACES_API_KEY | Pagalbinių duomenų apdorojimo skriptų raktas |

Ne visos integracijos reikalingos pagrindinės naudotojo
sąsajos paleidimui.

Slapti aplinkos kintamieji negali būti įtraukiami į Git
versijų kontrolę.

### 3. Duomenų bazės paruošimas

Kursinio darbo migracijos skirtos esamai pilKura duomenų bazei,
kurioje jau realizuota pagrindinė sistemos schema.

Migracijų taikymo seka:

1. alerts-v2-migration.sql
2. cheapest-stations-freshness.sql
3. alert-candidates-v2.sql
4. security-hardening.sql
5. telegram-token-security.sql
6. user-preferences.sql

Migracijų failai saugomi db/migrations kataloge.

Prieš taikant migracijas būtina patikrinti esamą duomenų
bazės schemą, migracijų būseną ir sukurti atsarginę kopiją.

Jau pritaikytų migracijų nereikia vykdyti pakartotinai.

Visiškai naujos duomenų bazės atkūrimas vien iš repozitorijoje
esančių SQL failų kursinio darbo metu nebuvo patikrintas.

### 4. Sistemos paleidimas

```bash
npm run dev
```

Sistema pasiekiama adresu:

http://localhost:3000

### 5. Produkcinės versijos kompiliavimas

```bash
npm run build
npm run start
```

## Autentifikacija

Naudotojų autentifikacijai naudojamas Supabase Auth Magic Link
mechanizmas.

Autentifikacijos procesas:

1. Naudotojas įveda el. pašto adresą.
2. Sistema išsiunčia prisijungimo nuorodą.
3. Naudotojas paspaudžia gautą nuorodą.
4. Auth callback apdoroja autentifikacijos kodą.
5. Sukuriama naudotojo sesija.
6. Naudotojas nukreipiamas į asmeninę sistemos dalį.

Naudotojų sesijų valdymui ir apsaugotų puslapių prieigos
kontrolei naudojamas src/proxy.ts failas.

## API maršrutai

| Maršrutas | Paskirtis |
| --- | --- |
| GET /api/preferences | Individualių nustatymų gavimas |
| PUT /api/preferences | Individualių nustatymų atnaujinimas |
| /api/admin/import | Degalų kainų duomenų importavimas |
| /api/geocode | Geografinės vietos paieška |
| /api/notify-alerts | Periodinis rekomendacijų tikrinimas |
| /api/lea-check | Naujų LEA duomenų tikrinimas |
| /api/telegram-webhook | Telegram paskyros susiejimas |
| /auth/callback | Autentifikacijos užbaigimas |

Periodinių užduočių API maršrutai apsaugoti CRON_SECRET
autentifikacijos mechanizmu.

Telegram webhook POST užklausos autentifikuojamos naudojant
TELEGRAM_WEBHOOK_SECRET.

## Testavimas

Kursinio darbo metu atlikti vienetiniai, duomenų bazės
integraciniai ir HTTP prieigos kontrolės testai.

### Automatiniai testai

```bash
npm test
```

### TypeScript tipų tikrinimas

```bash
npx tsc --noEmit
```

### Produkcinės versijos kompiliavimas

```bash
npm run build
```

### HTTP prieigos kontrolės testai

Pirmame terminale paleidžiama sistema:

```bash
npm run dev
```

Antrame PowerShell terminale vykdomas testavimo skriptas:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/test-http-security.ps1
```

### Duomenų bazės testai

SQL testavimo failai saugomi db/tests kataloge.

Testai vykdomi Supabase SQL Editor aplinkoje, naudojant
reikalingus duomenų bazėje esančius įrašus.

Duomenis modifikuojantys testai vykdomi transakcijose,
kurios užbaigiamos ROLLBACK operacija.

Rekomenduojama naudoti atskirą testavimo duomenų bazę.

### Testavimo rezultatai

2026-11-28 užfiksuoti šie rezultatai:

| Testavimo kategorija | Atlikta | Sėkminga |
| --- | ---: | ---: |
| Rekomendacijų algoritmas | 35 | 35 |
| CRON autentifikacija | 10 | 10 |
| RLS skaitymo izoliacija | 9 | 9 |
| RLS modifikavimo izoliacija | 8 | 8 |
| Anoniminė prieiga | 7 | 7 |
| Rekomendacijų RPC funkcijos | 5 | 5 |
| Telegram tokenų apsauga | 5 | 5 |
| HTTP prieigos kontrolė | 6 | 6 |
| Iš viso | 85 | 85 |

TypeScript tipų tikrinimas ir produkcinės versijos build
operacija taip pat atlikti sėkmingai.

Išsamesnė testavimo metodika ir apribojimai pateikiami
[testavimo dokumentacijoje](docs/TESTING.md).

## Kursinio darbo metu atlikti pakeitimai

- Centralizuotas degalinių rekomendacijų algoritmas.
- Patobulintas daugiakriteris rekomendacijų modelis.
- Centralizuotas kainų ir atstumų normalizavimas.
- Įtrauktas kainų duomenų aktualumo kriterijus.
- Realizuotas rekomendacijų įverčių paaiškinamumas.
- Sugriežtinta rekomendacijų kandidatų validacija.
- Patobulinta naudotojų duomenų izoliacija.
- Apribotos duomenų bazės prieigos privilegijos.
- Sustiprinta Telegram paskyros susiejimo apsauga.
- Centralizuota periodinių užduočių autentifikacija.
- Izoliuoti administraciniai LEA pranešimai.
- Sukurti automatiniai ir integraciniai testai.

## Žinomi apribojimai

- PostGIS sisteminių objektų privilegijos nėra visiškai
  apribotos dėl jų administracinės nuosavybės.
- Serverio duomenų bazės operacijoms naudojamas privilegijuotas
  PostgreSQL prisijungimas.
- Lygiagrečiai vykdomos periodinės užduotys gali sukelti
  pasikartojančius pranešimus.
- Realus Telegram pranešimų pristatymas kursinio darbo
  testavimo metu nebuvo patikrintas.
- Telegram tokenai yra vienkartiniai, tačiau neturi atskiro
  galiojimo termino.
- SQL integracinių testų rezultatai priklauso nuo duomenų
  bazėje esančių įrašų ir kainų aktualumo.
- Automatinio degalų kainų atnaujinimo infrastruktūra
  nėra visiškai atkurta.
- Geokodavimo paslaugai reikalinga veikianti išorinė
  infrastruktūra.
- Numatytieji rekomendacijų kriterijų svoriai parinkti projektavimo metu,
  neatliekant naudotojų preferencijų tyrimo.
- Neatnaujinus kainų ilgiau nei septynias dienas,
  sistema gali negrąžinti tinkamų rekomendacijų.
- Atlikti testai neapima visų galimų sistemos veikimo
  ir saugumo scenarijų.

## Diegimo būsena

Galutiniai III etapo aplikacijos pakeitimai realizuoti coursework-stage-3
Git šakoje ir patikrinti lokalioje aplinkoje.

Dalis duomenų bazės migracijų jau pritaikyta naudojamoje
Supabase duomenų bazėje.

Atnaujinta aplikacijos versija dar nėra įdiegta į produkcinę
Vercel aplinką.

Kadangi duomenų bazės prieigos privilegijos jau pakeistos,
ankstesnės aplikacijos versijos pranešimų istorijos įrašymo
funkcionalumas gali veikti netinkamai.

Prieš diegiant būtina patikrinti aplinkos kintamuosius,
duomenų bazės migracijų suderinamumą ir išorinių integracijų
veikimą.

## Papildoma dokumentacija

- [Sistemos architektūra](docs/ARCHITECTURE.md)
- [Rekomendacijų algoritmas](docs/RECOMMENDATION.md)
- [Sistemos testavimas](docs/TESTING.md)
## II etapo demonstracijos scenarijus

Paleidus sistemą komanda `npm run dev`, naršyklėje atidaromas
`http://localhost:3000/alerts` puslapis ir prisijungiama prie sistemos.

### Pagrindinės funkcijos demonstravimas

1. Pasirenkamas kuro tipas.
2. Nurodoma maksimali priimtina kuro kaina.
3. Pasirenkamas rekomendavimo režimas.
4. Nustatomas maksimalus atstumas ir naudotojo vieta.
5. Sukuriamas alertas.
6. Sistema atrenka tinkamas degalines, apskaičiuoja rekomendaciją
   ir pateikia rezultatą naudotojo sąsajoje.

Rekomendacijos kortelėje pateikiamas degalinės pavadinimas,
adresas, kuro kaina, atstumas, kainos atnaujinimo laikas
ir nuoroda į Google Maps.

Best match režime papildomai pateikiami kriterijų svoriai,
normalizuoti kriterijų įverčiai ir bendras rekomendacijos balas.

Jeigu tinkamų degalinių nėra, sistema pateikia informacinį
pranešimą ir negeneruoja kriterijų neatitinkančios rekomendacijos.

### Demonstraciniai scenarijai

| Kuro tipas | Kaina iki | Režimas | Atstumas |
|---|---:|---|---:|
| Benzinas 95 | 1.800 EUR/l | Best match | 30 km |
| Benzinas 95 | 1.800 EUR/l | Arčiausiai | 30 km |
| Benzinas 95 | 0.500 EUR/l | Best match | 30 km |
| Dyzelinas | 2.500 EUR/l | Pigiausiai | 20 km |

Rezultatai priklauso nuo naudotojo vietos ir aktualių
degalų kainų duomenų bazėje.

### Multi-Tenancy demonstravimas

Naudojamos dvi atskiros naudotojų paskyros. Pirmoji paskyra
atidaroma įprastame naršyklės lange, antroji – privačiame lange.

Abiejose paskyrose sukuriami skirtingi alertai. Patikrinama,
kad kiekvienas naudotojas mato tik savo alertus ir rekomendacijas.

Telegram susiejimas nėra būtinas rekomendacijoms svetainėje gauti.

## III etapo funkcionalumas

III etape realizuota:

- Naudotojo ir administratoriaus rolės.
- Administracinio API prieigos kontrolė.
- Individualūs rekomendacijų kriterijų svoriai.
- Individualių nustatymų izoliacija naudojant RLS.
- Autentifikuotas stateless REST API.
- Aplikacijos konteinerizacija naudojant Docker Compose.

Individualūs svoriai saugomi user_preferences lentelėje.
Kiekvieno kriterijaus reikšmė gali būti nuo 0 iki 100,
o visų trijų kriterijų suma turi būti lygi 100.

Nustatymai taikomi Best match rekomendavimo režimui.

## Paleidimas naudojant Docker

### Pradinis paruošimas

- Įdiegti Docker Desktop su Docker Compose.
- Paleisti Docker Engine.
- Paruošti Supabase duomenų bazę ir pritaikyti migracijas.
- Sukurti .env.local pagal .env.local.example.
- Įrašyti reikalingus aplinkos kintamuosius.
- Supabase Auth nustatymuose leisti lokalų autentifikacijos callback adresą.
- Užtikrinti, kad 3000 portas būtų laisvas.

### Paleidimo komanda

```bash
docker compose --env-file .env.local up --build
```

Sistema pasiekiama http://localhost:3000.

Konteineryje naudojama Node.js 24.18.0 Linux aplinka.
Aplikacija vykdoma neprivilegijuoto node naudotojo teisėmis.

Viešieji Supabase aplinkos kintamieji perduodami
kompiliavimo metu. Slapti serverio kintamieji
perduodami konteinerio paleidimo metu.

.env.local failas neįtraukiamas į Docker image.

Duomenų bazė ir autentifikacijos infrastruktūra
veikia Supabase debesijoje.

### Sustabdymas

```bash
docker compose --env-file .env.local down
```

## III etapo testavimo rezultatai

2026-12-03 atlikti bandymai:

| Testavimo kategorija | Atlikta | Sėkminga |
| --- | ---: | ---: |
| Rekomendacijų algoritmas | 35 | 35 |
| CRON autentifikacija | 10 | 10 |
| Naudotojų rolės | 10 | 10 |
| Individualių svorių validacija | 13 | 13 |
| Iš viso automatinių testų | 68 | 68 |
| Individualių nustatymų RLS testai | 4 | 4 |
| REST API praktiniai scenarijai | 6 | 6 |

Automatiniai testai paleidžiami komanda:

```bash
npm test
```

Individualių nustatymų izoliacijos testas:

db/tests/preferences-isolation.sql

Prieš vykdant SQL testą būtina nurodyti dviejų
testavimo paskyrų identifikatorius.

Docker image sukūrimas truko 84,8 sekundės.
Next.js serveris konteineryje pasiruošė per 158 ms.
Patvirtinta Node.js versija ir neprivilegijuotas naudotojas.

## III etapo demonstracijos scenarijus

1. Paleisti sistemą naudojant Docker Compose.
2. Prisijungti su dviem atskiromis paskyromis.
3. Parodyti atskirus naudotojų alertus.
4. Sukurti Best match rekomendavimo taisyklę.
5. Pakeisti individualius rekomendacijų svorius.
6. Parodyti nustatymų poveikį rekomendacijai.
7. Patikrinti, kad kitos paskyros nustatymai nepasikeitė.
8. Pademonstruoti administratoriaus prieigos kontrolę.
9. Pademonstruoti GET ir PUT /api/preferences.
10. Paleisti automatinius ir duomenų izoliacijos testus.

## III etapo dokumentacija

- [Galutinė architektūra](docs/ARCHITECTURE.md)
- [Kokybės atributų patikrinimas](docs/QUALITY_ATTRIBUTES.md)
- [Testavimo metodika ir rezultatai](docs/TESTING.md)
- [Rekomendacijų algoritmas](docs/RECOMMENDATION.md)

## Papildomi III etapo apribojimai

- Administratoriaus rolė nustatoma pagal ADMIN_EMAIL.
- Administracinio importavimo užklausų dažnio ribojimas
  naudoja konkretaus serverio proceso atmintį.
- Stateless principas demonstruojamas individualių
  nustatymų REST API.
- Konteinerizuotai aplikacijai reikalingas interneto
  ryšys su Supabase.
- Telegram pranešimų veikimas su individualiais
  rekomendacijų svoriais atskirai dar nepatikrintas.
## Naujausias testavimo rezultatas

2026-12-03: npm test - 80/80 PASS.

LEA importas palaiko bendrus istorinius CSV failus.
Naujausios kainos atrenkamos automatiskai narsykleje,
o serveris papildomai validuoja importuojamus duomenis.

