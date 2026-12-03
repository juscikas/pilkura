# pilKura – išmanioji degalų kainų rekomendavimo sistema

pilKura yra internetinė degalų kainų stebėjimo ir personalizuotų
degalinių rekomendacijų sistema, leidžianti naudotojams pasirinkti
tinkamiausią degalinę pagal kainą, geografinį atstumą ir duomenų
aktualumą.

Sistema naudoja Lietuvos energetikos agentūros (LEA) skelbiamus
degalų kainų duomenis, PostgreSQL duomenų bazę su PostGIS plėtiniu
ir Telegram pranešimų integraciją.

**Svetainė:** [pilkura.lt](https://pilkura.lt)

## Pagrindinis funkcionalumas

- Degalų kainų peržiūra visoje Lietuvoje.
- Pigiausių degalinių paieška.
- Benzino 95, dyzelino ir LPG kainų palyginimas.
- Naudotojų autentifikacija naudojant Magic Link.
- Personalizuotų degalų kainų stebėjimo taisyklių kūrimas.
- Degalų tipo, kainos, prekės ženklo ir paieškos spindulio pasirinkimas.
- Geografinė degalinių paieška naudojant PostGIS.
- Daugiakriteris degalinių rekomendavimas.
- Individualūs rekomendacijų kriterijų svoriai.
- Telegram paskyros susiejimas ir automatiniai pranešimai.
- Administracinis LEA kainų duomenų importavimas.
- Administratoriaus informavimas apie naujus LEA duomenis.
- Naudotojų ir administratoriaus prieigos kontrolė.
- Šviesi ir tamsi naudotojo sąsajos tema.

## Naudojamos technologijos

| Technologija | Paskirtis |
| --- | --- |
| Next.js 16.4.6 | Internetinės sistemos karkasas |
| React 19.2.4 | Naudotojo sąsaja |
| TypeScript | Tipizuota programavimo kalba |
| Tailwind CSS | Naudotojo sąsajos stiliai |
| Node.js 24 | Serverio ir pagalbinių skriptų vykdymas |
| PostgreSQL | Reliacinė duomenų bazė |
| PostGIS | Geografiniai skaičiavimai |
| Supabase | Duomenų bazės ir autentifikacijos infrastruktūra |
| Telegram Bot API | Pranešimų siuntimas |
| Photon | Adresų geokodavimas |
| Docker | Aplikacijos konteinerizacija |
| Vercel | Internetinės sistemos talpinimas |
| Git | Programinio kodo versijų kontrolė |

## Sistemos architektūra

Sistema realizuota naudojant Next.js App Router architektūrą.
Naudotojo sąsaja, serverio veiksmai ir API maršrutai yra
organizuojami viename projekte.

Duomenys saugomi PostgreSQL duomenų bazėje, o geografiniai
skaičiavimai atliekami naudojant PostGIS funkcijas.

Rekomendacijų algoritmas realizuotas kaip atskiras TypeScript
modulis, naudojamas naudotojo sąsajoje ir automatinių
pranešimų mechanizmuose.

Naudotojų duomenų izoliacija užtikrinama duomenų bazės
Row-Level Security politikomis, prieigos privilegijomis
ir papildoma nuosavybės kontrole serverio lygmeniu.

## Rekomendacijų algoritmas

Sistema palaiko tris rekomendavimo režimus:

| Režimas | Aprašymas |
| --- | --- |
| Cheapest | Parenkama pigiausia tinkama degalinė |
| Closest | Parenkama artimiausia tinkama degalinė |
| Best match | Parenkama geriausiai kelis kriterijus atitinkanti degalinė |

Numatytieji Best match kriterijų svoriai:

| Kriterijus | Svoris |
| --- | ---: |
| Degalų kaina | 60 % |
| Atstumas iki degalinės | 30 % |
| Duomenų aktualumas | 10 % |

Kiekvienas naudotojas gali individualiai keisti kriterijų
svorius. Jų suma turi būti lygi 100 %.

Kainos ir atstumo reikšmės normalizuojamos naudojant
Min-Max normalizavimo metodą.

Algoritmas atmeta netinkamas kainas, atstumus, datas ir
senesnius nei septynių dienų kainų duomenis.

Jeigu tinkamų degalinių nėra, sistema nepateikia
naudotojo kriterijų neatitinkančios rekomendacijos.

Išsamus matematinis modelis pateikiamas
[rekomendacijų algoritmo dokumentacijoje](docs/RECOMMENDATION.md).

## Degalų kainų duomenys

Sistema naudoja Lietuvos energetikos agentūros (LEA)
skelbiamus degalų kainų duomenis.

Importavimo modulis palaiko istorinių duomenų CSV failus
ir automatiškai atrenka naujausios datos tinkamus įrašus.

Duomenų filtravimas atliekamas naršyklėje, o serveris
papildomai validuoja gaunamus duomenis.

Duomenų bazės transakcijos, unikalus LEA kainų indeksas
ir UPSERT operacijos naudojamos saugiam kainų atnaujinimui
bei pasikartojančių įrašų prevencijai.

2026-12-03 atlikto importavimo rezultatai:

| Rodiklis | Rezultatas |
| --- | ---: |
| Originalaus CSV failo dydis | 33,99 MB |
| Serveriui perduoto failo dydis | 196,4 KB |
| Perduodamų duomenų sumažinimas | 99,42 % |
| Apdorotos duomenų eilutės | 348 649 |
| Atrinktos naujausios kainų eilutės | 2 043 |
| Atnaujintos degalinės | 732 |
| Importuoti kainų įrašai | 1 995 |

## Projekto struktūra

```text
pilkura/
├── data/                 # OSM geografiniai duomenys
├── db/
│   ├── schema.sql        # Duomenų bazės schema
│   ├── migrations/       # Duomenų bazės migracijos
│   └── tests/            # SQL saugumo testai
├── docs/                 # Techninė dokumentacija
├── notify/               # Alternatyvus pranešimų mechanizmas
├── public/               # Statiniai resursai
├── scripts/              # Pagalbiniai skriptai
├── src/
│   ├── app/              # Puslapiai ir API maršrutai
│   ├── components/       # Naudotojo sąsajos komponentai
│   ├── lib/
│   │   ├── auth/
│   │   ├── lea/
│   │   ├── notifications/
│   │   ├── preferences/
│   │   ├── recommendation/
│   │   ├── security/
│   │   └── supabase/
│   └── proxy.ts
├── .env.local.example
├── Dockerfile
├── compose.yaml
├── package.json
├── tsconfig.json
├── vercel.json
└── README.md
```

## Sistemos paleidimas

### Reikalavimai

- Node.js 24.
- npm.
- Git.
- Supabase projektas su paruošta PostgreSQL duomenų baze.
- PostGIS plėtinys.

Sistema testuota naudojant Node.js 24.18.0.

### 1. Repozitorijos klonavimas

```bash
git clone https://github.com/juscikas/pilkura.git
cd pilkura
npm ci
```

### 2. Aplinkos kintamųjų konfigūravimas

Windows PowerShell aplinkoje:

```powershell
Copy-Item .env.local.example .env.local
```

Į `.env.local` failą įrašomos naudojamos infrastruktūros
reikšmės.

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

Ne visos išorinės integracijos reikalingos pagrindinės
naudotojo sąsajos paleidimui.

Slapti aplinkos kintamieji negali būti įtraukiami
į Git versijų kontrolę.

### 3. Duomenų bazės paruošimas

Duomenų bazės schema saugoma `db/schema.sql` faile.

Esamos pilKura duomenų bazės migracijų taikymo seka:

1. `alerts-v2-migration.sql`
2. `cheapest-stations-freshness.sql`
3. `alert-candidates-v2.sql`
4. `security-hardening.sql`
5. `telegram-token-security.sql`
6. `user-preferences.sql`
7. `lea-price-uniqueness.sql`

Migracijų failai saugomi `db/migrations/` kataloge.

Prieš taikant migracijas būtina patikrinti esamą duomenų
bazės schemą, migracijų būseną ir sukurti atsarginę kopiją.

Jau pritaikytų migracijų nereikia vykdyti pakartotinai.

Visiškai naujos duomenų bazės atkūrimas vien iš repozitorijoje
esančių SQL failų dar nėra patikrintas.

### 4. Sistemos paleidimas lokaliai

```bash
npm run dev
```

Sistema pasiekiama adresu http://localhost:3000.

Supabase Auth nustatymuose turi būti leidžiamas lokalus
autentifikacijos callback adresas.

### 5. Produkcinės versijos paleidimas

```bash
npm run build
npm start
```

## Paleidimas naudojant Docker

Reikalingas Docker Engine su Docker Compose.

Prieš paleidžiant būtina sukonfigūruoti `.env.local` failą,
paruošti Supabase duomenų bazę ir užtikrinti, kad 3000
portas būtų laisvas.

```bash
docker compose --env-file .env.local up --build
```

Sistema pasiekiama adresu http://localhost:3000.

Konteineryje naudojama Node.js 24.18.0 Linux aplinka.
Aplikacija vykdoma neprivilegijuoto naudotojo teisėmis.

Viešieji Supabase aplinkos kintamieji perduodami
kompiliavimo metu, o slapti serverio kintamieji –
konteinerio paleidimo metu.

Duomenų bazė ir autentifikacijos infrastruktūra
veikia Supabase debesijoje.

Konteinerio sustabdymas:

```bash
docker compose --env-file .env.local down
```

## API maršrutai

| Maršrutas | Paskirtis |
| --- | --- |
| GET /api/preferences | Individualių nustatymų gavimas |
| PUT /api/preferences | Individualių nustatymų atnaujinimas |
| /api/admin/import | Degalų kainų importavimas |
| /api/geocode | Geografinės vietos paieška |
| /api/notify-alerts | Periodinis rekomendacijų tikrinimas |
| /api/lea-check | Naujų LEA duomenų tikrinimas |
| /api/telegram-webhook | Telegram paskyros susiejimas |
| /auth/callback | Autentifikacijos užbaigimas |

## Saugumas

Sistema naudoja bendrą duomenų bazę keliems naudotojams,
tačiau asmeniniai naudotojų duomenys yra izoliuojami.

Pagrindiniai saugumo mechanizmai:

- Supabase Auth autentifikacija.
- PostgreSQL Row-Level Security politikos.
- Naudotojų duomenų nuosavybės kontrolė.
- Naudotojo ir administratoriaus rolės.
- Apribotos duomenų bazės prieigos privilegijos.
- Apsaugotos rekomendacijų RPC funkcijos.
- Parametrizuotos SQL užklausos.
- CRON užklausų autentifikacija.
- Telegram webhook autentifikacija.
- Vienkartiniai Telegram paskyros susiejimo tokenai.
- Administracinių užklausų dažnio ribojimas.

## Testavimas

Automatiniai testai:

```bash
npm test
```

TypeScript tipų tikrinimas:

```bash
npx tsc --noEmit
```

Produkcinės versijos kompiliavimas:

```bash
npm run build
```

### Automatinių testų rezultatai

2026-12-03:

| Testavimo kategorija | Atlikta | Sėkminga |
| --- | ---: | ---: |
| Rekomendacijų algoritmas | 35 | 35 |
| CRON autentifikacija | 10 | 10 |
| Naudotojų rolės | 10 | 10 |
| Individualių svorių validacija | 13 | 13 |
| LEA CSV apdorojimas | 12 | 12 |
| **Iš viso** | **80** | **80** |

Papildomai atliekami duomenų bazės izoliacijos,
HTTP prieigos kontrolės ir funkciniai testai.

SQL testai saugomi `db/tests/` kataloge.

HTTP saugumo testai paleidžiami veikiant aplikacijai:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/test-http-security.ps1
```

Duomenų bazės testams rekomenduojama naudoti atskirą
testavimo aplinką.

## Žinomi apribojimai

- Kainų aktualumas priklauso nuo naujausių LEA duomenų importavimo.
- Automatinio kainų atnaujinimo infrastruktūra nėra visiškai atkurta.
- Neatpažintos degalinės importavimo metu automatiškai nesukuriamos.
- Adresų paieškai reikalinga veikianti Photon infrastruktūra.
- Atstumas iki degalinės skaičiuojamas tiesia linija.
- Administratoriaus rolė nustatoma pagal ADMIN_EMAIL.
- Užklausų dažnio ribojimas naudoja serverio proceso atmintį.
- Telegram susiejimo tokenai neturi atskiro galiojimo termino.
- Lygiagrečios periodinės užduotys gali sukelti pasikartojančius pranešimus.
- Telegram pranešimai su individualiais svoriais dar nėra atskirai patikrinti.
- Serverio duomenų bazės operacijoms naudojamas privilegijuotas prisijungimas.
- PostGIS sisteminių objektų privilegijos nėra visiškai apribotos.
- Atlikti testai neapima visų galimų veikimo ir saugumo scenarijų.

## Papildoma dokumentacija

- [Sistemos architektūra](docs/ARCHITECTURE.md)
- [Rekomendacijų algoritmas](docs/RECOMMENDATION.md)
- [Kokybės atributai](docs/QUALITY_ATTRIBUTES.md)
- [Testavimo metodika ir rezultatai](docs/TESTING.md)