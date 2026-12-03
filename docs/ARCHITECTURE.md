# pilKura – galutinės sistemos architektūros dokumentas

Programų sistemų projektavimas
Kursinio darbo III dalis
2026-12-03

## 1. Projekto aprašymas

pilKura – internetinė degalų kainų palyginimo ir degalinių rekomendavimo sistema.

Sistema padeda naudotojams pasirinkti tinkamiausią degalinę pagal degalų kainą, atstumą ir kainos duomenų aktualumą.

Naudotojai gali kurti individualias rekomendavimo taisykles, nustatyti pageidaujamą degalų rūšį, maksimalią kainą, paieškos spindulį ir rekomendavimo režimą.

III etape sistema papildyta individualiais rekomendavimo kriterijų svoriais, naudotojų rolėmis, stateless REST API ir Docker konteinerizacija.

## 2. Projektavimas galutinėje sistemoje

### 2.1. Naudotojo veiksmas

Nagrinėjamas scenarijus – individualizuotos degalinės rekomendacijos gavimas naudojant Best match režimą.

Prisijungęs naudotojas nustato:

- Degalų rūšį.
- Maksimalią degalų kainą.
- Geografinę vietą.
- Maksimalų paieškos spindulį.
- Rekomendavimo režimą.
- Individualius kainos, atstumo ir aktualumo svorius.

Sistema atrenka tinkamas degalines, apskaičiuoja jų įverčius pagal naudotojo kriterijus ir pateikia tinkamiausią rekomendaciją.

Rezultate pateikiamas degalinės pavadinimas, adresas, degalų kaina, atstumas, duomenų atnaujinimo laikas ir rekomendacijos įvertis.

Jeigu tinkamų kandidatų nėra, sistema pateikia informaciją, kad rekomendacija nerasta.

### 2.2. Sistemos schema

```mermaid
flowchart TD
    U[Naudotojas]
    UI[Next.js naudotojo sąsaja]
    AUTH[Supabase Auth]
    API[Server Actions ir REST API]
    PREF[Individualių nustatymų modulis]
    DB[(PostgreSQL ir PostGIS)]
    RPC[Degalinių kandidatų atranka]
    REC[Rekomendacijų algoritmas]
    RESULT[Rekomendacijos atvaizdavimas]
    CRON[Periodinių pranešimų modulis]
    TG[Telegram Bot API]

    U -->|Paieškos kriterijai ir svoriai| UI
    UI -->|Užklausa| API
    API -->|Autentifikacija| AUTH
    API -->|Naudotojo ID| PREF
    PREF -->|Individualūs svoriai| DB
    API -->|Alert ID| RPC
    RPC -->|Kaina, vieta, spindulys| DB
    DB -->|Tinkami kandidatai| RPC
    RPC --> REC
    PREF -->|Kriterijų svoriai| REC
    REC -->|Geriausias kandidatas| RESULT
    RESULT --> U
    CRON --> DB
    CRON --> REC
    CRON --> TG
```

### 2.3. Komponentų atsakomybės

| Komponentas | Atsakomybė | Realizacijos vieta |
| --- | --- | --- |
| Naudotojo sąsaja | Rekomendavimo taisyklės įvedimas | src/app/alerts/AlertForm.tsx |
| Nustatymų sąsaja | Individualių kriterijų svorių keitimas | src/app/alerts/PreferencesForm.tsx |
| Server Actions | Taisyklių kūrimas, keitimas ir trynimas | src/app/alerts/actions.ts |
| Nustatymų Server Action | Nustatymų išsaugojimas | src/app/alerts/preferences-actions.ts |
| Autentifikacija | Prisijungusio naudotojo identifikavimas | src/lib/supabase/server.ts |
| Prieigos kontrolė | Apsaugotų puslapių autorizacija | src/proxy.ts |
| Rolių modulis | Naudotojo rolės nustatymas | src/lib/auth/roles.ts |
| REST API | Individualių nustatymų gavimas ir keitimas | src/app/api/preferences/route.ts |
| Nustatymų modulis | Nustatymų gavimas ir išsaugojimas | src/lib/preferences/server.ts |
| Svorių validacija | Svorių tikrinimas ir konvertavimas | src/lib/preferences/weights.ts |
| Kandidatų atranka | Degalinių filtravimas pagal naudotojo kriterijus | db/migrations/alert-candidates-v2.sql |
| Rekomendacijų modulis | Kandidatų vertinimas ir rikiavimas | src/lib/recommendation/recommend.ts |
| Rezultatų atvaizdavimas | Rekomendacijų pateikimas naudotojui | src/app/alerts/AlertsList.tsx |
| Rekomendacijų koordinavimas | Kandidatų ir nustatymų perdavimas algoritmui | src/app/alerts/page.tsx |
| Periodiniai pranešimai | Automatinis rekomendacijų tikrinimas | src/app/api/notify-alerts/route.ts |
| Duomenų izoliacija | Individualių nustatymų RLS politikos | db/migrations/user-preferences.sql |

### 2.4. Duomenų kelias

1. Naudotojas sukuria rekomendavimo taisyklę.
2. Serveris patikrina naudotojo autentifikaciją.
3. Rekomendavimo taisyklė išsaugoma alerts lentelėje.
4. Serveris gauna individualius naudotojo svorius iš user_preferences lentelės.
5. PostgreSQL funkcija get_alert_candidates_v2 atrenka tinkamas degalines.
6. PostGIS naudojamas geografiniam atstumui ir paieškos spinduliui apskaičiuoti.
7. Kandidatai perduodami rekomendacijų algoritmui.
8. Algoritmas apskaičiuoja kandidatų įverčius.
9. Geriausias kandidatas pateikiamas naudotojo sąsajoje.
10. Esant tinkamai Telegram konfigūracijai, rekomendacija gali būti siunčiama pranešimu.

### 2.5. Projektavimo sprendimas ir jo pagrindimas

Pagrindinis projektavimo sprendimas – rekomendacijų algoritmo atskyrimas nuo naudotojo sąsajos, duomenų bazės ir pranešimų siuntimo logikos.

Algoritmas realizuotas faile:

[src/lib/recommendation/recommend.ts](../src/lib/recommendation/recommend.ts)

Pagrindinės funkcijos:

- rankCandidates – kandidatų filtravimas, vertinimas ir rikiavimas.
- recommend – geriausios rekomendacijos ir jos įverčio grąžinimas.
- pickWinner – geriausio kandidato grąžinimas.

Algoritmas nepriklauso nuo React komponentų, HTTP užklausų ar tiesioginio prisijungimo prie duomenų bazės.

Jis gauna kandidatų masyvą, rekomendavimo režimą ir papildomus nustatymus.

Šis sprendimas leidžia tą pačią rekomendavimo logiką naudoti:

- Naudotojo rekomendacijų puslapyje.
- Kuriant naują rekomendavimo taisyklę.
- Periodinio pranešimų tikrinimo API.
- Atskirame pranešimų vykdymo skripte.
- Automatiniuose testuose.

Taikomas atsakomybių atskyrimo principas ir vengiama programinio kodo dubliavimo (DRY).

III etape individualūs naudotojų svoriai integruoti perduodant papildomus parametrus esamam algoritmui.

Dėl šio sprendimo nereikėjo kurti atskiro rekomendavimo algoritmo kiekvienam naudotojui.

### 2.6. Rekomendavimo taisyklė

Sistema palaiko tris rekomendavimo režimus:

- Cheapest – mažiausia kaina.
- Closest – mažiausias atstumas.
- Best match – individualiai svertinis kriterijų įvertis.

Best match režime naudojama formulė:

S = Wp * P + Wd * D + Wf * F

Kur:

- S – bendras kandidato įvertis.
- P – normalizuotas kainos įvertis.
- D – normalizuotas atstumo įvertis.
- F – duomenų senumo įvertis.
- Wp – kainos svoris.
- Wd – atstumo svoris.
- Wf – aktualumo svoris.

Mažesnis bendras įvertis reiškia tinkamesnį kandidatą.

Numatytieji kriterijų svoriai:

| Kriterijus | Svoris |
| --- | ---: |
| Kaina | 60 % |
| Atstumas | 30 % |
| Aktualumas | 10 % |

III etape naudotojas gali individualiai pakeisti šiuos svorius.

Visų trijų svorių suma turi būti lygi 100 procentų.

### 2.7. Nedidelis pakeitimas ir testas

Galimas nedidelis sistemos pakeitimas – numatytųjų kriterijų svorių pakeitimas iš 60/30/10 į 50/40/10.

Pakeitimo vieta:

src/lib/preferences/weights.ts

Konstanta DEFAULT_USER_WEIGHTS.

Pakeitimas būtų taikomas naudotojams, kurie dar neturi išsaugotos individualios konfigūracijos.

Norint pakeisti numatytąsias reikšmes visoje sistemoje, papildomai reikėtų suderinti periodinių pranešimų SQL užklausų COALESCE reikšmes ir duomenų bazės lentelės numatytąsias reikšmes.

Testavimo scenarijus:

- Įvestis: naudotojas neturi išsaugotų individualių nustatymų.
- Laukiamas rezultatas: grąžinami nauji numatytieji svoriai 50/40/10.
- Konvertavimo rezultatas: 0.5/0.4/0.1.
- Naudotojai, turintys išsaugotus nustatymus, išlaiko ankstesnes reikšmes.

Esami testai:

- src/lib/preferences/weights.test.ts
- src/lib/recommendation/recommend.test.ts

Šis pakeitimas aprašomas kaip galimas plėtros scenarijus. Galutinėje sistemoje išlaikomi 60/30/10 numatytieji svoriai.

### 2.8. Pagrindinės funkcijos regresinis testavimas

II etape sukurti 35 rekomendacijų algoritmo testai išlaikyti III etape.

Papildomai sukurti 13 individualių kriterijų svorių testų ir 10 naudotojų rolių testų.

Testavimo komanda:

```bash
npm test
```

2026-12-03 rezultatas:

- Tests: 68
- Pass: 68
- Fail: 0

Visi 35 pagrindinės rekomendavimo funkcijos testai išliko sėkmingi.

## 3. Pagrindinis kokybės atributas

### 3.1. Saugumas

Pagrindinis galutinės sistemos kokybės atributas – saugumas.

Sistema aptarnauja kelis naudotojus, todėl svarbu užtikrinti, kad naudotojai negalėtų pasiekti ar keisti svetimų duomenų bei vykdyti administracinių operacijų neturėdami tam reikalingų teisių.

Saugumui užtikrinti naudojami:

- Supabase Auth.
- PostgreSQL Row-Level Security.
- Serverio lygmens autentifikacija ir autorizacija.
- Naudotojų rolės.
- Individualių nustatymų izoliacija.
- Periodinių užklausų autentifikacija.

### 3.2. Pakartojamas bandymas

Bandymų aplinka:

- Windows.
- Node.js 24.18.0.
- Next.js 16.4.6.
- Supabase PostgreSQL.
- Dvi atskiros naudotojų paskyros.

Automatiniai testai paleidžiami naudojant:

```bash
npm test
```

Duomenų izoliacijos testas:

[db/tests/preferences-isolation.sql](../db/tests/preferences-isolation.sql)

Išsamūs testavimo žingsniai:

[QUALITY_ATTRIBUTES.md](QUALITY_ATTRIBUTES.md)

### 3.3. Faktiniai rezultatai

| Sėkmės kriterijus | Faktinis rezultatas | Išvada |
| --- | --- | --- |
| Rolių testai sėkmingi | 10/10 | Pasiekta |
| CRON autentifikacijos testai sėkmingi | 10/10 | Pasiekta |
| Individualių nustatymų izoliacija | 4/4 | Pasiekta |
| REST API saugumo scenarijai | 2/2 | Pasiekta |
| Administracinio API prieigos kontrolė | 3/3 | Pasiekta |
| Visi pasirinkti saugumo scenarijai sėkmingi | 29/29 | Pasiekta |

Atlikti bandymai patvirtina saugumo kriterijų įvykdymą testuotomis sąlygomis.

Rezultatai neįrodo absoliutaus sistemos saugumo.

## 4. SaaS veikimas ir paleidimas

### 4.1. Prisijungimas ir klientų izoliacija

Naudotojai autentifikuojami naudojant Supabase Auth.

Serveris gauna autentifikuoto naudotojo identifikatorių naudodamas auth.getUser().

Individualių naudotojų duomenys atskiriami pagal user_id.

Šioje sistemoje SaaS klientas yra individuali naudotojo paskyra. Atskiros organizacijų hierarchijos nerealizuotos.

Duomenų bazės lygmeniu naudojama RLS taisyklė:

auth.uid() = user_id

Individualių nustatymų lentelėje realizuotos SELECT, INSERT ir UPDATE politikos.

Serverio lygmeniu nustatymų skaitymo ir išsaugojimo funkcijos naudoja autentifikuoto naudotojo identifikatorių.

REST API neleidžia naudotojui pateikti user_id lauko.

Atliktų izoliacijos testų rezultatai:

| Veiksmas | Rezultatas |
| --- | --- |
| A naudotojas skaito savo nustatymus | Leidžiama |
| A naudotojas skaito B nustatymus | Blokuojama |
| A naudotojas keičia B nustatymus | Blokuojama |
| A naudotojas keičia savo nustatymus | Leidžiama |
| A naudotojas perduoda svetimą user_id REST API | HTTP 400 |

Realizacija:

- src/lib/preferences/server.ts
- src/app/api/preferences/route.ts
- db/migrations/user-preferences.sql
- db/tests/preferences-isolation.sql

### 4.2. Naudotojų rolės

Sistemoje realizuotos dvi rolės:

- user – įprastas naudotojas.
- admin – administratorius.

Administratorius nustatomas pagal autentifikuoto naudotojo el. pašto adresą ir ADMIN_EMAIL aplinkos kintamąjį.

Jeigu administratoriaus konfigūracija nepateikta, administratoriaus teisės nesuteikiamos.

Rolių nustatymo logika centralizuota faile:

[src/lib/auth/roles.ts](../src/lib/auth/roles.ts)

Administracinė prieiga tikrinama:

- src/proxy.ts
- src/app/api/admin/import/route.ts

Nagrinėjamas administracinis veiksmas – degalų kainų importavimas.

| Naudotojas | Faktinis rezultatas |
| --- | --- |
| Neprisijungęs naudotojas | HTTP 401 |
| Įprastas naudotojas | HTTP 403 |
| Administratorius su tinkamu ADMIN_SECRET, nepateikus failo | HTTP 400 |

Administratoriaus užklausa pasiekė failo validacijos etapą, o teisių neturinčių naudotojų užklausos buvo atmestos anksčiau.

### 4.3. Individuali kliento konfigūracija

Kiekvienas naudotojas gali individualiai nustatyti rekomendavimo kriterijų svorius.

Nustatymai saugomi user_preferences lentelėje.

| Laukas | Paskirtis |
| --- | --- |
| user_id | Naudotojo identifikatorius |
| price_weight | Kainos kriterijaus svoris |
| distance_weight | Atstumo kriterijaus svoris |
| freshness_weight | Aktualumo kriterijaus svoris |
| updated_at | Nustatymų atnaujinimo laikas |

Duomenų bazėje tikrinama, kad kiekvieno kriterijaus reikšmė būtų nuo 0 iki 100, o jų suma būtų lygi 100.

Praktinio bandymo metu dviejose paskyrose išsaugotos skirtingos konfigūracijos.

| Naudotojas | Kaina | Atstumas | Aktualumas |
| --- | ---: | ---: | ---: |
| A | 100 % | 0 % | 0 % |
| B | 0 % | 0 % | 100 % |

Duomenų bazėje patvirtinta, kad abu naudotojai turi atskirus nustatymų įrašus.

A naudotojui taikomas kainos prioritetas, o B naudotojui – duomenų aktualumo prioritetas.

Automatiniai rekomendacijų algoritmo testai papildomai patvirtina, kad kriterijų svoriai gali pakeisti kandidatų pasirinkimą.

Individualių nustatymų izoliacijos testai patvirtina, kad vienas naudotojas negali pakeisti kito naudotojo konfigūracijos.

Dviejų paskyrų rekomendacijų palyginimas naudojant identišką kandidatų rinkinį realioje naudotojo sąsajoje atskirai dar neužfiksuotas.

### 4.4. Stateless REST API

Realizuoti du REST API metodai:

| Metodas | Maršrutas | Paskirtis |
| --- | --- | --- |
| GET | /api/preferences | Individualių nustatymų gavimas |
| PUT | /api/preferences | Individualių nustatymų keitimas |

Realizacija:

[src/app/api/preferences/route.ts](../src/app/api/preferences/route.ts)

PUT užklausos pavyzdys:

```json
{
  "price": 70,
  "distance": 20,
  "freshness": 10
}
```

Užklausos apdorojimo eiga:

1. Serveris patikrina autentifikacijos duomenis.
2. Nustato prisijungusio naudotojo identifikatorių.
3. Patikrina pateiktus JSON duomenis.
4. Patikrina kriterijų svorių reikšmes ir sumą.
5. Išsaugo nustatymus PostgreSQL duomenų bazėje.
6. Grąžina rezultatą JSON formatu.

API nesaugo individualių nustatymų serverio proceso atmintyje tarp užklausų.

Kiekviena užklausa turi jai apdoroti reikalingą autentifikacijos informaciją.

Todėl užklausą gali apdoroti kitas tinkamai sukonfigūruotas serverio procesas, turintis prieigą prie tos pačios duomenų bazės.

Praktinio testavimo metu perkrovus serverį individualūs nustatymai išliko.

Stateless principas demonstruojamas nustatymų REST API. Administracinio importavimo užklausų dažnio ribojimas vis dar naudoja konkretaus serverio proceso atmintį.

### 4.5. Vietinis paleidimas

Aplikacija konteinerizuota naudojant Docker ir Docker Compose.

Konteinerizacijos failai:

- Dockerfile
- .dockerignore
- compose.yaml

Naudojama kelių etapų Docker image surinkimo strategija.

Pirmajame etape įdiegiamos priklausomybės ir sukompiliuojama Next.js aplikacija.

Antrajame etape paruošiama aplikacijos vykdymo aplinka.

Aplikacija vykdoma naudojant Node.js 24.18.0 ir neprivilegijuotą node naudotoją.

Slapti aplinkos kintamieji perduodami konteinerio paleidimo metu naudojant .env.local failą.

Viešieji Supabase kintamieji papildomai perduodami aplikacijos kompiliavimo metu.

.env.local failas neįtraukiamas į Docker image.

Po README aprašyto pradinio paruošimo sistema paleidžiama viena komanda:

```bash
docker compose --env-file .env.local up --build
```

Aplikacijos adresas:

http://localhost:3000

### 4.6. Diegimo architektūra

```mermaid
flowchart TD
    B[Naudotojo naršyklė]

    subgraph Docker[Docker konteineris]
        N[Next.js 16.4.6]
        A[REST API ir Server Actions]
        R[Rekomendacijų modulis]
        N --> A
        A --> R
    end

    subgraph Supabase[Supabase Cloud]
        AUTH[Supabase Auth]
        DB[(PostgreSQL ir PostGIS)]
    end

    B -->|HTTP 3000| N
    A -->|HTTPS| AUTH
    A -->|HTTPS arba SQL| DB
```

Duomenų bazė nekonteinerizuojama, nes naudojama esama Supabase debesijos infrastruktūra.

Docker konteineriui reikalingas interneto ryšys.

### 4.7. Konteinerizacijos rezultatai

| Rodiklis | Faktinis rezultatas |
| --- | --- |
| Docker versija | 29.10.1 |
| Docker Compose versija | 5.8.1 |
| Docker image sukūrimo trukmė | 84,8 s |
| Next.js serverio pasiruošimo trukmė | 158 ms |
| Node.js versija konteineryje | 24.18.0 |
| Konteinerio būsena | Up |
| Vykdymo naudotojas | node |
| Aplikacijos portas | 3000 |

Papildomos patikrinimo komandos:

```bash
docker ps
docker exec pilkura-web node --version
docker exec pilkura-web whoami
```

Patvirtintas sėkmingas aplikacijos surinkimas ir serverio paleidimas konteineryje.

Funkcinis testavimas Docker aplinkoje atliktas sekmingai: 7/7 scenarijai.

## 5. Architektūros pakeitimai nuo I etapo

Pradinis projektas:

[pilKura-kursinio-I-dalis.md](https://github.com/juscikas/pilkura/blob/coursework/pilKura-kursinio-I-dalis.md)

| I etapo planas | Galutinis sprendimas | Pakeitimo priežastis ir pasekmė |
| --- | --- | --- |
| Degalinių pasirinkimo modulis | Atskiras TypeScript rekomendacijų modulis | Algoritmą galima naudoti skirtingose sistemos dalyse ir testuoti nepriklausomai |
| Mobiliesiems naudotojams skirta sistema | Internetinė Next.js aplikacija | Pasirinkta naršyklėje pasiekiama sistema, nereikalaujanti atskiro diegimo telefone |
| Degalinių atranka pagal kainą ir atstumą | Papildomai vertinamas duomenų aktualumas | Sumažinama pasenusių kainų rekomendavimo rizika |
| Rekomendavimo kriterijai | Individualūs kriterijų svoriai | Naudotojai gali pritaikyti rekomendacijas savo poreikiams |
| Duomenų saugojimas PostgreSQL | Supabase PostgreSQL su PostGIS ir RLS | Geografinės užklausos ir duomenų izoliacija realizuojamos duomenų bazės lygmeniu |
| Naudojamumas kaip pagrindinis kokybės atributas | Saugumas | SaaS architektūroje svarbi duomenų izoliacija, kurią galima patikrinti pakartojamais testais |

Pagrindinė sistemos paskirtis nuo I etapo nepasikeitė.

Galutinė sistema papildyta autentifikacija, naudotojų rolėmis, individualia konfigūracija ir konteinerizuota vykdymo aplinka.

## 6. AI panaudojimas

Kursinio darbo metu naudotas ChatGPT.

AI naudotas kaip pagalbinis programavimo, testavimo ir dokumentacijos rengimo įrankis.

| Įrankis ir užduotis | Kas sugeneruota ir panaudota | Kas atmesta arba pakeista | Kaip patikrinta |
| --- | --- | --- | --- |
| ChatGPT – rekomendacijų algoritmas | Kandidatų filtravimo ir vertinimo logika | Logika pritaikyta esamai duomenų struktūrai ir aktualumo kriterijui | 35 algoritmo testai |
| ChatGPT – saugumas | RLS politikų ir autentifikacijos sprendimų pasiūlymai | Sprendimai pritaikyti esamai Supabase infrastruktūrai | SQL izoliacijos ir HTTP prieigos testai |
| ChatGPT – individualūs nustatymai | Svorių validacija, serverio funkcijos ir naudotojo sąsaja | Nustatymai integruoti į esamą rekomendavimo modulį, nekuriant atskiro algoritmo | 13 svorių testų ir praktinis testavimas |
| ChatGPT – REST API | GET ir PUT metodų realizacija | API apribotas autentifikuoto naudotojo nustatymais, neleidžiant perduoti user_id | 6 praktiniai scenarijai |
| ChatGPT – Docker | Dockerfile ir Compose konfigūracija | Duomenų bazė palikta Supabase debesijoje | Docker build ir konteinerio paleidimas |
| ChatGPT – dokumentacija | README ir architektūros dokumentų struktūra bei tekstas | Nepatikrinti rezultatai neįtraukiami kaip patvirtinti bandymai | Palyginimas su kodo pakeitimais ir testų išvestimis |

AI pasiūlymai buvo integruojami į projektą etapais.

Pakeitimai tikrinami naudojant TypeScript kompiliatorių, automatinius testus, SQL užklausas ir praktinį aplikacijos testavimą.

Galutinėje sistemoje rekomendacijos generuojamos deterministiniu algoritmu, o ne generatyviniu AI modeliu.

## 7. Sistemos apribojimai

- Rekomendacijos priklauso nuo degalų kainų duomenų aktualumo.
- Senesni nei septynių dienų kainų duomenys atmetami.
- Geografinis atstumas skaičiuojamas tiesia linija, o ne pagal kelių maršrutą.
- Administratoriaus rolė nustatoma pagal ADMIN_EMAIL.
- Dinaminis administratorių rolių valdymas nerealizuotas.
- Administracinio importavimo rate limiteris naudoja serverio proceso atmintį.
- Konteinerizuotai aplikacijai reikalingas interneto ryšys su Supabase.
- Telegram pranešimų veikimas su individualiais svoriais atskirai dar nepatikrintas.
- Naudojamumo kaip papildomo kokybės atributo bandymai dar neatlikti.
- III etapo versijos diegimas produkcinėje Vercel aplinkoje dar nepatvirtintas.

## 8. Išvados

III etape pilKura papildyta SaaS sistemai reikalingais autentifikacijos, autorizacijos, duomenų izoliacijos ir individualios konfigūracijos sprendimais.

Pagrindinis rekomendacijų algoritmas išlaikytas ir papildytas individualių kriterijų svorių naudojimu.

Visi 68 automatiniai testai buvo sėkmingi.

Pasirinkto saugumo atributo 29 testavimo scenarijai patvirtino nustatytų kriterijų pasiekimą testuotomis sąlygomis.

Realizuotas autentifikuotas stateless REST API ir patvirtintas aplikacijos surinkimas bei paleidimas Docker konteineryje.

Sistema turi atskirtus komponentus, todėl rekomendavimo logiką, naudotojo sąsają ir duomenų saugojimo mechanizmus galima tobulinti nepriklausomai.

## LEA duomenu importavimo patobulinimas

2026-12-03 importavimo modulis pritaikytas naujam LEA
istoriniu duomenu CSV formatui.

Realizacija:
- src/lib/lea/csv.ts - bendras CSV apdorojimo modulis.
- src/app/admin/import/page.tsx - filtravimas narsykleje.
- src/app/api/admin/import/route.ts - serverio validacija,
  transakcijos ir UPSERT.
- db/migrations/lea-price-uniqueness.sql - unikalus LEA indeksas.

Naujausia data nustatoma automatiskai, nepriklausomai
nuo eiluciu isdestymo. Serveriui perduodamos tik
naujausios datos tinkamos kainos.

Praktinio bandymo rezultatai:
- Originalus failas: 33.99 MB.
- Serveriui perduotas failas: 196.4 KB.
- Perduodamu duomenu kiekis sumazintas 99.42%.
- Apdorota 348649 eiluciu.
- Atrinktos 2043 kainu eilutes.
- Atnaujintos 732 degalines.
- Importuoti 1995 kainu irasai.
- Aptiktos 5 neatpazintos degalines.

Sprendimas leidzia prisitaikyti prie pasikeitusio
isorinio duomenu saltinio nekeičiant rekomendaciju
algoritmo.
