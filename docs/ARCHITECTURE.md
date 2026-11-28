# pilKura – sistemos architektūra

## 1. Sistemos paskirtis

pilKura yra internetinė degalų kainų stebėjimo ir personalizuotų
rekomendacijų sistema, skirta Lietuvos degalinių kainų analizei.

Sistema leidžia naudotojams nustatyti individualius degalų
paieškos kriterijus ir gauti pranešimus, kai randama jų
poreikius atitinkanti degalinė.

Pagrindiniai rekomendavimo kriterijai yra degalų kaina,
geografinis atstumas ir kainų duomenų aktualumas.

Kursinio darbo metu tobulinama anksčiau sukurta sistema,
centralizuojant rekomendacijų algoritmą, stiprinant naudotojų
duomenų izoliaciją ir realizuojant papildomus prieigos
kontrolės bei testavimo mechanizmus.

## 2. Bendroji sistemos architektūra

Sistema realizuota naudojant modulinę klientas–serveris
architektūrą.

Pagrindiniai sistemos komponentai:

- Naudotojo sąsaja.
- Aplikacijos serveris.
- Autentifikacijos infrastruktūra.
- Reliacinė duomenų bazė.
- Rekomendacijų algoritmas.
- Periodinių užduočių vykdymo mechanizmas.
- Išorinių paslaugų integracijos.

Naudotojo sąsaja ir aplikacijos serveris realizuoti viename
Next.js projekte, naudojant App Router architektūrą.

Rekomendacijų algoritmas atskirtas nuo naudotojo sąsajos,
duomenų bazės užklausų ir pranešimų siuntimo logikos.

### 2.1. Sistemos komponentų diagrama

```mermaid
flowchart TD
    U[Naudotojas] --> UI[Next.js naudotojo sąsaja]
    A[Administratorius] --> UI

    UI --> SERVER[Server Actions ir API Routes]
    UI --> AUTH[Supabase Auth]

    SERVER --> AUTH
    SERVER --> DB[(PostgreSQL ir PostGIS)]
    SERVER --> REC[Rekomendacijų modulis]

    CRON[Periodinės užduotys] --> SERVER
    WORKER[Pranešimų skriptas] --> DB
    WORKER --> REC

    SERVER --> TG[Telegram Bot API]
    WORKER --> TG

    LEA[LEA kainų duomenys] --> SERVER
    SERVER --> GEO[Photon geokodavimo paslauga]
```

## 3. Sistemos sluoksniai

### 3.1. Naudotojo sąsajos sluoksnis

Naudotojo sąsaja realizuota naudojant React, Next.js
ir Tailwind CSS technologijas.

Pagrindinės naudotojo sąsajos funkcijos:

- Degalų kainų peržiūra.
- Naudotojo autentifikacija.
- Individualių paieškos taisyklių kūrimas.
- Esamų taisyklių peržiūra ir valdymas.
- Telegram paskyros susiejimas.
- Administracinis kainų duomenų importavimas.

Naudotojo sąsajos komponentai saugomi src/app kataloge.

### 3.2. Aplikacijos logikos sluoksnis

Aplikacijos logika realizuota naudojant Next.js Server Actions
ir API Routes.

Šis sluoksnis atsakingas už:

- Naudotojų veiksmų apdorojimą.
- Įvesties duomenų validaciją.
- Prieigos teisių tikrinimą.
- Duomenų bazės užklausų vykdymą.
- Rekomendacijų algoritmo iškvietimą.
- Pranešimų siuntimą.
- Išorinių paslaugų integraciją.

### 3.3. Rekomendacijų sluoksnis

Rekomendacijų algoritmas realizuotas kaip nepriklausomas
TypeScript modulis:

src/lib/recommendation/

Modulį sudaro:

| Failas | Paskirtis |
| --- | --- |
| types.ts | Duomenų tipai ir algoritmo konfigūracija |
| recommend.ts | Kandidatų validacija, vertinimas ir rikiavimas |
| recommend.test.ts | Automatiniai algoritmo testai |

Modulis tiesiogiai neatlieka duomenų bazės užklausų ir
nesiunčia pranešimų.

Jam perduodamas rekomendacijų kandidatų sąrašas, pagal kurį
apskaičiuojami kriterijų įverčiai ir parenkamas tinkamiausias
kandidatas.

Toks sprendimas sumažina programinio kodo dubliavimą ir
leidžia algoritmą testuoti nepriklausomai nuo infrastruktūros.

### 3.4. Duomenų sluoksnis

Duomenų sluoksnis realizuotas naudojant PostgreSQL duomenų
bazę, talpinamą Supabase infrastruktūroje.

PostGIS plėtinys naudojamas geografinėms koordinatėms
saugoti ir atstumams tarp geografinių taškų apskaičiuoti.

Duomenų bazėje realizuojami:

- Reliaciniai ryšiai.
- Pirminiai ir išoriniai raktai.
- Duomenų validavimo apribojimai.
- Indeksai.
- SQL funkcijos.
- Duomenų bazės pažiūros.
- Row-Level Security politikos.
- Prieigos privilegijos.

## 4. Duomenų bazės architektūra

Pradinė duomenų bazės struktūra aprašyta db/schema.sql
faile.

Vėlesni struktūros pakeitimai realizuojami SQL migracijomis,
saugomomis db/migrations kataloge.

Pradinis schema.sql failas neatspindi visų vėliau
produkcinėje duomenų bazėje atliktų pakeitimų.

Toliau aprašoma kursinio darbo metu naudota faktinė
duomenų bazės struktūra.

### 4.1. Pagrindinės lentelės

| Lentelė | Paskirtis |
| --- | --- |
| auth.users | Autentifikuotų naudotojų duomenys |
| municipalities | Savivaldybių informacija ir koordinatės |
| stations | Degalinių informacija ir koordinatės |
| station_prices | Istoriniai degalų kainų duomenys |
| alerts | Individualios naudotojų paieškos taisyklės |
| notifications_log | Išsiųstų pranešimų istorija |
| telegram_links | Naudotojų ir Telegram paskyrų susiejimas |
| cron_heartbeats | Periodinių užduočių vykdymo būsena |
| lea_reminder_log | Administracinių LEA pranešimų istorija |

Papildomai naudojama current_prices pažiūra, skirta
naujausiai kiekvienos degalinės kiekvieno degalų tipo
kainai gauti.

### 4.2. Esybių ryšių diagrama

```mermaid
erDiagram
    USERS ||--o{ ALERTS : owns
    USERS ||--o| TELEGRAM_LINKS : links
    USERS o|--o{ STATION_PRICES : reports
    STATIONS ||--o{ STATION_PRICES : has
    ALERTS ||--o{ NOTIFICATIONS_LOG : generates
    STATIONS ||--o{ NOTIFICATIONS_LOG : referenced_by

    USERS {
        uuid id PK
    }

    MUNICIPALITIES {
        bigint id PK
        text name
        geography location
        integer station_count
    }

    STATIONS {
        uuid id PK
        text company
        text municipality
        text address
        geography location
        text geo_quality
        text place_id
    }

    STATION_PRICES {
        bigint id PK
        uuid station_id FK
        text fuel_type
        numeric price
        text source
        uuid reported_by FK
        timestamptz reported_at
    }

    ALERTS {
        uuid id PK
        uuid user_id FK
        text fuel_type
        numeric target_price
        geography location
        text location_label
        numeric max_radius_km
        text match_mode
        text brand
        boolean active
    }

    NOTIFICATIONS_LOG {
        bigint id PK
        uuid alert_id FK
        uuid station_id FK
        numeric price
        timestamptz sent_at
    }

    TELEGRAM_LINKS {
        uuid user_id PK, FK
        uuid link_token UK
        bigint chat_id
        timestamptz linked_at
        timestamptz created_at
    }
```

Diagramoje USERS žymi Supabase auth.users lentelę.

Pateikiamos pagrindinės verslo esybės ir jų ryšiai.
Techniniai laukai bei pagalbinės infrastruktūros lentelės
diagramoje pateikiami ne visi.

Savivaldybės pavadinimas stations lentelėje saugomas
tekstiniu municipality lauku, todėl tarp stations ir
municipalities nėra tiesioginio išorinio rakto ryšio.

### 4.3. Degalinių duomenys

Stations lentelėje saugoma:

- Unikalus degalinės identifikatorius.
- Degalinės įmonė arba prekės ženklas.
- Savivaldybė.
- Adresas.
- Geografinės koordinatės.
- Geokodavimo kokybės požymis.
- Papildomas Google Place ID identifikatorius.

Geografinėms koordinatėms naudojamas PostGIS duomenų tipas:

geography(Point, 4326)

Geografinių užklausų efektyvumui naudojamas GiST indeksas.

### 4.4. Degalų kainų istorija

Station_prices lentelėje saugomos ne tik dabartinės,
bet ir ankstesnės degalų kainos.

Kiekvienas kainos įrašas susiejamas su konkrečia degaline,
degalų tipu, duomenų šaltiniu ir kainos pateikimo laiku.

Palaikomi degalų tipai:

- diesel – dyzelinas.
- petrol95 – benzinas 95.
- lpg – suskystintos naftos dujos.

Naujausiai kainai gauti naudojama current_prices pažiūra.

Pažiūra realizuota naudojant PostgreSQL DISTINCT ON
konstrukciją, grupuojant įrašus pagal station_id ir fuel_type
bei rikiuojant pagal reported_at mažėjančia tvarka.

Kainų istorija išsaugoma, todėl naujas kainos įrašas
neperrašo ankstesnės kainos.

### 4.5. Individualios paieškos taisyklės

Alerts lentelėje saugomos naudotojų sukurtos individualios
degalų paieškos taisyklės.

Kiekviena taisyklė turi:

- Naudotojo identifikatorių.
- Degalų tipą.
- Maksimalią priimtiną degalų kainą.
- Naudotojo pasirinktą geografinę vietą.
- Maksimalų paieškos spindulį.
- Rekomendavimo režimą.
- Pasirinktinį degalinės prekės ženklą.
- Aktyvumo būseną.

Naudotojas gali turėti kelias nepriklausomas paieškos
taisykles.

### 4.6. Pranešimų istorija

Notifications_log lentelėje saugomi sėkmingai išsiųstų
pranešimų įrašai.

Pranešimas susiejamas su paieškos taisykle, degaline,
degalų kaina ir išsiuntimo laiku.

Pranešimų istorija naudojama siekiant sumažinti
pasikartojančių pranešimų skaičių.

Skirtinguose pranešimų vykdymo komponentuose naudojamos
skirtingos pasikartojimų tikrinimo sąlygos.

Sistema negarantuoja, kad lygiagrečiai vykdomos užduotys
niekada nesukels pasikartojančių pranešimų.

## 5. Multi-Tenancy architektūra

### 5.1. Pasirinktas architektūrinis modelis

Sistemoje naudojamas bendros duomenų bazės ir bendros
duomenų bazės schemos Multi-Tenancy modelis:

Shared Database, Shared Schema.

Kiekvienas autentifikuotas naudotojas laikomas atskiru
loginiu sistemos nuomininku (tenant).

Visi naudotojai naudojasi ta pačia aplikacija ir duomenų
baze, tačiau jų asmeniniai duomenys logiškai izoliuojami.

Naudotojo identifikatorius user_id naudojamas kaip
nuomininko identifikatorius.

Šis modelis pasirinktas dėl:

- Paprastesnio infrastruktūros administravimo.
- Mažesnių infrastruktūros sąnaudų.
- Bendrų degalinių ir kainų duomenų naudojimo.
- Centralizuoto sistemos atnaujinimo.
- Galimybės realizuoti izoliaciją duomenų bazės lygmeniu.

### 5.2. Bendri ir individualūs duomenys

Bendri sistemos duomenys:

- Degalinės.
- Degalų kainos.
- Savivaldybės.

Individualūs naudotojų duomenys:

- Paieškos taisyklės.
- Telegram paskyros susiejimo informacija.
- Pranešimų istorija.

Administraciniai duomenys:

- Periodinių užduočių vykdymo būsena.
- LEA administracinių pranešimų istorija.

### 5.3. Loginės duomenų izoliacijos diagrama

```mermaid
flowchart TD
    A[Naudotojas A]
    B[Naudotojas B]

    A --> AUTH[Supabase Auth]
    B --> AUTH

    AUTH --> RLS[Row-Level Security]

    RLS --> DA[Naudotojo A individualūs duomenys]
    RLS --> DB[Naudotojo B individualūs duomenys]
    RLS --> COMMON[Bendri degalinių ir kainų duomenys]

    subgraph DATABASE[Bendra PostgreSQL duomenų bazė]
        DA
        DB
        COMMON
    end
```

RLS mechanizmas nustato, kuriuos individualius įrašus
gali pasiekti konkretus autentifikuotas naudotojas.

Diagrama vaizduoja loginį, o ne fizinį duomenų atskyrimą.

### 5.4. Row-Level Security

Row-Level Security leidžia apriboti prieigą prie atskirų
duomenų bazės lentelių eilučių.

Alerts lentelėje naudotojo identifikatorius lyginamas
su autentifikuotos sesijos identifikatoriumi.

Pagrindinė nuosavybės tikrinimo sąlyga:

```sql
auth.uid() = user_id
```

SELECT, UPDATE ir DELETE operacijoms naudojamos USING
sąlygos.

INSERT operacijoms naudojama WITH CHECK sąlyga.

Kai UPDATE politikoje nėra atskiros WITH CHECK sąlygos,
PostgreSQL taiko USING sąlygą ir naujai įrašo būsenai.

Tai neleidžia naudotojui perduoti savo įrašo nuosavybės
kitam naudotojui tiesiogiai pakeičiant user_id.

### 5.5. Pranešimų istorijos izoliacija

Notifications_log lentelėje nėra tiesioginio user_id lauko.

Pranešimo nuosavybė nustatoma per ryšį su alerts lentele.

Loginis prieigos tikrinimo principas:

```sql
EXISTS (
    SELECT 1
    FROM alerts
    WHERE alerts.id = notifications_log.alert_id
      AND alerts.user_id = auth.uid()
)
```

Tokiu būdu naudotojas gali peržiūrėti tik savo paieškos
taisyklėms priklausančią pranešimų istoriją.

Pranešimų istorijos įrašymą atlieka serverio komponentai.

### 5.6. Prieigos teisių matrica

| Objektas | Anoniminis naudotojas | Autentifikuotas naudotojas |
| --- | --- | --- |
| stations | Skaitymas | Skaitymas |
| station_prices | Skaitymas | Skaitymas |
| municipalities | Skaitymas | Skaitymas |
| current_prices | Skaitymas | Skaitymas |
| alerts | Nėra prieigos | Savo įrašų CRUD |
| notifications_log | Nėra prieigos | Savo istorijos skaitymas |
| telegram_links | Nėra prieigos | Savo įrašo skaitymas ir ribotas kūrimas |
| cron_heartbeats | Nėra prieigos | Nėra prieigos |
| lea_reminder_log | Nėra prieigos | Nėra prieigos |

Autentifikuotas naudotojas telegram_links lentelėje gali
tiesiogiai įrašyti tik savo user_id reikšmę.

Tokenas ir kiti numatytieji laukai generuojami duomenų
bazės lygmeniu.

Serverio komponentai naudoja atskirą privilegijuotą
PostgreSQL prisijungimą administracinėms operacijoms.

Ši matrica aprašo pagrindinius aplikacijos objektus,
o ne visus PostgreSQL ir PostGIS sisteminius objektus.

### 5.7. Papildoma nuosavybės kontrolė

Kursinio darbo metu naudotojų duomenų izoliacija
sustiprinta serverio lygmeniu.

Paieškos taisyklių modifikavimo ir šalinimo operacijose
tikrinamas ne tik įrašo identifikatorius, bet ir
autentifikuoto naudotojo identifikatorius.

Pranešimų istorijos įrašymo metu tikrinama, ar konkreti
paieškos taisyklė priklauso nurodytam naudotojui.

Taip realizuojami keli vienas kitą papildantys
prieigos kontrolės mechanizmai.

## 6. Geografinė kandidatų atranka

Geografinei kandidatų atrankai naudojamos PostGIS
ST_DWithin ir ST_Distance funkcijos.

ST_DWithin funkcija nustato, ar degalinė patenka į
naudotojo pasirinktą paieškos spindulį.

ST_Distance funkcija apskaičiuoja atstumą tarp naudotojo
pasirinktos vietos ir degalinės.

Atstumas iš metrų konvertuojamas į kilometrus.

Kandidatų atrankos metu tikrinama:

- Paieškos taisyklės aktyvumo būsena.
- Degalų tipas.
- Maksimali priimtina kaina.
- Maksimalus paieškos spindulys.
- Pasirinktas prekės ženklas, jeigu jis nurodytas.
- Kainų duomenų aktualumas.

Apskaičiuojamas geografinis atstumas, o ne realus
važiavimo keliais maršruto ilgis.

## 7. Rekomendacijų generavimo procesas

### 7.1. Rekomendacija sukūrus paieškos taisyklę

```mermaid
sequenceDiagram
    actor U as Naudotojas
    participant A as Server Action
    participant S as Supabase Auth
    participant D as PostgreSQL
    participant R as Rekomendacijų modulis
    participant T as Telegram API

    U->>A: Sukuria paieškos taisyklę
    A->>S: Patikrina naudotojo sesiją
    S-->>A: Naudotojo identifikatorius
    A->>D: Išsaugo paieškos taisyklę
    A->>D: get_alert_candidates_v2
    D-->>A: Tinkami kandidatai
    A->>R: Perduoda kandidatus
    R-->>A: Geriausias kandidatas arba null

    opt Rastas kandidatas ir susieta Telegram paskyra
        A->>D: Patikrina nuosavybę ir pranešimų istoriją
        A->>T: Siunčia pranešimą
        T-->>A: Siuntimo rezultatas
        A->>D: Išsaugo sėkmingo siuntimo įrašą
    end
```

### 7.2. Periodinis rekomendacijų tikrinimas

Periodinių užduočių vykdymo metu:

1. Patikrinama užklausos autentifikacija.
2. Iš duomenų bazės atrenkamos aktyvios paieškos taisyklės.
3. Atrenkami tinkami degalinių kandidatai.
4. Kandidatai grupuojami pagal paieškos taisyklę.
5. Iškviečiamas bendras rekomendacijų algoritmas.
6. Patikrinama ankstesnių pranešimų istorija.
7. Nustatoma susieta Telegram paskyra.
8. Išsiunčiamas pranešimas.
9. Išsaugomas sėkmingo siuntimo įrašas.

Bendras rekomendacijų modulis naudojamas:

- src/app/alerts/actions.ts
- src/app/api/notify-alerts/route.ts
- notify/notify-alerts.js

Taip užtikrinama vienoda kandidatų vertinimo logika
skirtinguose sistemos komponentuose.

## 8. Autentifikacija ir prieigos kontrolė

### 8.1. Naudotojų autentifikacija

Naudotojų autentifikacijai naudojamas Supabase Auth
Magic Link mechanizmas.

Naudotojas autentifikuojamas naudojant el. paštu
atsiųstą prisijungimo nuorodą.

Sėkmingai autentifikavus naudotoją sukuriama sesija,
kurios identifikatorius naudojamas prieigos kontrolei.

### 8.2. Rekomendacijų RPC funkcija

Individualiems rekomendacijų kandidatams gauti naudojama:

get_alert_candidates_v2(p_alert_id uuid)

Funkcija realizuota naudojant SECURITY DEFINER mechanizmą.

Kadangi funkcija vykdoma su jos savininko privilegijomis,
joje aiškiai tikrinama paieškos taisyklės nuosavybė:

```sql
a.user_id = auth.uid()
```

Funkcijos vykdymo teisė suteikta authenticated rolei.

Anoniminiai naudotojai neturi teisės vykdyti šios funkcijos.

Funkcijoje taip pat tikrinamos kandidatų kainos,
geografiniai kriterijai ir duomenų aktualumas.

### 8.3. Periodinių užduočių autentifikacija

Periodinių užduočių API maršrutai apsaugoti naudojant
CRON_SECRET aplinkos kintamąjį.

Užklausoje pateikiama Authorization antraštė su Bearer
autentifikacijos reikšme.

Autentifikacijos logika centralizuota faile:

src/lib/security/cron-auth.ts

Autentifikacijos mechanizmas:

- Atmeta užklausas be Authorization antraštės.
- Atmeta neteisingą autentifikacijos reikšmę.
- Atmeta užklausas, kai serverio raktas nesukonfigūruotas.
- Naudoja timingSafeEqual reikšmių palyginimui.

Neautorizuotoms užklausoms grąžinamas HTTP 401 statusas.

## 9. Telegram integracija

### 9.1. Paskyros susiejimas

Telegram paskyros susiejimui naudojamas unikalus UUID
tokenas.

Susiejimo procesas:

1. Autentifikuotas naudotojas inicijuoja susiejimą.
2. Duomenų bazėje sukuriamas susiejimo įrašas.
3. Sugeneruojamas unikalus susiejimo tokenas.
4. Naudotojas atidaro Telegram botą su šiuo tokenu.
5. Telegram perduoda užklausą webhook maršrutui.
6. Patikrinama webhook autentifikacija.
7. Patikrinamas tokenas ir susiejimo būsena.
8. Išsaugomas Telegram pokalbio identifikatorius.
9. Panaudotas tokenas pakeičiamas nauju.

### 9.2. Vienkartinio tokeno apsauga

Kursinio darbo metu įgyvendintas atominis Telegram
susiejimo įrašo atnaujinimas.

Atnaujinimas atliekamas tik tuo atveju, kai tokenas
sutampa ir paskyra dar nėra susieta.

Pagrindinės atnaujinimo sąlygos:

```sql
WHERE link_token = $2::uuid
  AND chat_id IS NULL
```

Sėkmingo atnaujinimo metu sugeneruojamas naujas tokenas.

Papildomai duomenų bazėje realizuotas UNIQUE apribojimas
link_token laukui.

Šis mechanizmas neleidžia pakartotinai panaudoti jau
panaudoto tokeno ar perrašyti susietos paskyros per
atnaujintą webhook maršrutą.

Atskiras telegram-bot kataloge esantis ankstesnis boto
vykdymo komponentas nebuvo išsamiai audituotas pagal
naują susiejimo mechanizmą.

### 9.3. Webhook autentifikacija

Telegram webhook užklausos tikrinamos pagal antraštę:

X-Telegram-Bot-Api-Secret-Token

Antraštės reikšmė lyginama su TELEGRAM_WEBHOOK_SECRET
aplinkos kintamuoju.

Užklausos atmetamos, jeigu autentifikacijos reikšmė
nepateikta, neteisinga arba nesukonfigūruota serveryje.

## 10. Išorinės integracijos

### 10.1. Lietuvos energetikos agentūra

Pagrindinis degalų kainų duomenų šaltinis yra Lietuvos
energetikos agentūros skelbiami CSV duomenys.

Duomenų importavimo metu kainos susiejamos su
duomenų bazėje esančiomis degalinėmis.

Kainų istorija papildoma naujais įrašais.

2026-11-27 kainų atnaujinimo metu importuoti 1935 kainų
įrašai, susieti su 710 degalinių.

Visiškas importuotų kainų atitikties pirminiam šaltiniui
auditas nebuvo atliktas.

### 10.2. Geokodavimo infrastruktūra

Adresų paieškai aplikacijoje numatyta Photon
geokodavimo paslaugos integracija.

Ankstesniuose projekto etapuose degalinių koordinačių
paruošimui naudoti OpenStreetMap ir Lietuvos adresų
registro duomenys bei rankinė koordinačių patikra.

Geokodavimo paslaugos veikimas priklauso nuo išorinės
infrastruktūros prieinamumo.

### 10.3. Administraciniai LEA pranešimai

Periodinė LEA tikrinimo užduotis nustato, ar paskelbti
nauji degalų kainų duomenys.

Kursinio darbo metu administracinių pranešimų gavėjas
atskirtas nuo įprastų sistemos naudotojų.

Gavėjas nustatomas naudojant LEA_ADMIN_CHAT_ID aplinkos
kintamąjį.

Pranešimo istorijos įrašas sukuriamas tik po sėkmingo
Telegram API atsakymo.

Šis komponentas informuoja administratorių apie naujus
duomenis, tačiau pats neatlieka viso automatinio kainų
importavimo proceso.

## 11. Diegimo architektūra

```mermaid
flowchart TD
    USER[Naudotojo naršyklė]
    TELEGRAM[Telegram platforma]
    LEA[LEA duomenų šaltinis]
    PHOTON[Photon paslauga]

    subgraph VERCEL[Vercel infrastruktūra]
        APP[Next.js aplikacija]
        JOBS[Periodinės užduotys]
    end

    subgraph SUPABASE[Supabase infrastruktūra]
        AUTH[Supabase Auth]
        DB[(PostgreSQL ir PostGIS)]
    end

    USER --> APP
    APP --> AUTH
    APP --> DB
    JOBS --> APP
    APP --> TELEGRAM
    TELEGRAM --> APP
    APP --> LEA
    APP --> PHOTON
```

Diagrama vaizduoja sistemos diegimo modelį, o ne
patvirtintą visų komponentų veikimo būseną.

Viešoji pilKura versija talpinama Vercel infrastruktūroje.

Kursinio darbo metu atlikti aplikacijos pakeitimai
saugomi coursework Git šakoje ir patikrinti lokalioje
aplinkoje.

Atnaujinta aplikacijos versija dar nėra įdiegta
į produkcinę aplinką.

## 12. Duomenų bazės migracijos

Kursinio darbo metu sukurtos keturios naujos migracijos.

| Migracija | Paskirtis |
| --- | --- |
| cheapest-stations-freshness.sql | Pasenusių kainų pašalinimas iš pigiausių degalinių rezultatų |
| alert-candidates-v2.sql | Aktualumo ir nuosavybės kontrolę palaikanti RPC funkcija |
| security-hardening.sql | Aplikacijos objektų prieigos privilegijų apribojimas |
| telegram-token-security.sql | Telegram tokenų unikalumo užtikrinimas |

Ankstesnė alerts-v2-migration.sql migracija nėra naujas
kursinio darbo rezultatas.

Migracijų failai saugomi Git versijų kontrolės sistemoje,
siekiant dokumentuoti duomenų bazės struktūros pakeitimus.

## 13. Architektūrinių sprendimų pagrindimas

| Sprendimas | Pagrindimas |
| --- | --- |
| Bendra duomenų bazė | Mažesnės infrastruktūros sąnaudos |
| Shared Schema modelis | Paprastesnis bendrų duomenų naudojimas |
| Row-Level Security | Naudotojų duomenų izoliacija DB lygmeniu |
| PostGIS | Geografinė kandidatų atranka |
| Atskiras rekomendacijų modulis | Kodo pakartotinis naudojimas ir testuojamumas |
| Min-Max normalizavimas | Skirtingų matavimo vienetų kriterijų palyginimas |
| Svertinis vertinimas | Kelių rekomendavimo kriterijų sujungimas |
| Telegram integracija | Pranešimų pateikimas už aplikacijos ribų |
| SQL migracijos | Duomenų bazės pakeitimų atsekamumas |
| Git coursework šaka | Pradinės ir patobulintos versijų atskyrimas |

## 14. Architektūros apribojimai

- Shared Schema modelis užtikrina loginę, bet ne fizinę
  naudotojų duomenų izoliaciją.
- Privilegijuoti serverio komponentai gali apeiti RLS,
  todėl jų prieigos kontrolė priklauso nuo serverio logikos.
- PostGIS sisteminių objektų privilegijos nėra visiškai
  apribotos dėl administracinės objektų nuosavybės.
- Telegram tokenams nėra realizuotas atskiras galiojimo
  terminas.
- Lygiagrečios periodinės užduotys gali sukelti
  pasikartojančius pranešimus.
- Ankstesnis atskiras Telegram boto komponentas nebuvo
  išsamiai patikrintas pagal naujus saugumo reikalavimus.
- Išorinių integracijų veikimas priklauso nuo jų
  prieinamumo ir konfigūracijos.
- Visiškai automatinis degalų kainų atnaujinimas
  nėra atkurtas.
- Visiškas duomenų bazės atkūrimas nuo nulio nebuvo
  patikrintas.
- Sistemos apkrovos ir našumo testavimas nebuvo atliktas.
- Atnaujintos aplikacijos diegimas produkcinėje aplinkoje
  dar neatliktas.

## 15. Susijusi dokumentacija

- [Projekto aprašymas](../README.md)
- [Rekomendacijų algoritmas](RECOMMENDATION.md)
- [Sistemos testavimas](TESTING.md)
## 16. Personalizuotų rekomendacijų atvaizdavimo architektūra

II etapo metu rekomendacijų generavimo funkcionalumas papildytas
tiesioginiu rezultatų atvaizdavimu naudotojo sąsajoje.

Anksčiau personalizuotos rekomendacijos daugiausia buvo
perduodamos naudotojui Telegram pranešimais. Patobulintoje
realizacijoje rekomendacijos taip pat pateikiamos alertų puslapyje.

### 16.1. Realizacijos komponentai

| Failas | Atsakomybė |
|---|---|
| src/app/alerts/page.tsx | Serverinis alertų ir rekomendacijų duomenų paruošimas |
| src/app/alerts/AlertsList.tsx | Alertų ir rekomendacijų kortelių atvaizdavimas |
| src/app/alerts/AlertForm.tsx | Naudotojo kriterijų įvedimas |
| src/lib/recommendation/recommend.ts | Centralizuotas rekomendacijų algoritmas |
| db/migrations/alert-candidates-v2.sql | Kandidatų atranka ir nuosavybės kontrolė |

### 16.2. Rekomendacijos pateikimo procesas

1. Naudotojas prisijungia prie sistemos.
2. Serverinis komponentas nuskaito naudotojo alertus.
3. Patikrinama kiekvieno alerto aktyvumo būsena.
4. Aktyviems alertams iškviečiama get_alert_candidates_v2 funkcija.
5. Duomenų bazėje atrenkami tinkami kandidatai.
6. Rekomendacijų algoritmas apskaičiuoja geriausią kandidatą.
7. Apskaičiuotas rezultatas perduodamas naudotojo sąsajai.
8. Naudotojui atvaizduojama rekomendacijos kortelė.

Rekomendacijų skaičiavimas atliekamas serverio pusėje.
Naudotojo sąsajai perduodamas apskaičiuotas rezultatas.

Kandidatų atranka atliekama naudojant autentifikuoto
naudotojo kontekstą ir duomenų bazės nuosavybės kontrolę.

Rekomendacijų algoritmas nėra dubliuojamas naudotojo sąsajoje.
Naudojamas bendras rekomendacijų modulis.

### 16.3. Rekomendacijos būsenos

Sistema palaiko keturias pagrindines atvaizdavimo būsenas:

- Rekomendacija rasta.
- Tinkamų degalinių nerasta.
- Alertas pristabdytas.
- Rekomendacijos apskaičiavimo klaida.

Best match režime papildomai pateikiamas algoritmo
sprendimo paaiškinimas, leidžiantis naudotojui suprasti
kriterijų įtaką galutiniam rezultatui.
