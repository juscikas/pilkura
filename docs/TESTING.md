# pilKura – sistemos testavimas

## 1. Testavimo tikslas

Testavimo tikslas yra patikrinti kursinio darbo metu
patobulintos pilKura sistemos funkcionalumą, rekomendacijų
algoritmo korektiškumą, naudotojų duomenų izoliaciją
ir prieigos kontrolės mechanizmų veikimą.

Testavimo metu siekiama nustatyti, ar:

- Rekomendacijų algoritmas tinkamai vertina kandidatus.
- Netinkami ir pasenę duomenys yra atmetami.
- Naudotojai negali pasiekti kitų naudotojų individualių duomenų.
- Anoniminiai naudotojai negali pasiekti privačių duomenų.
- Rekomendacijų RPC funkcijos tikrina įrašų nuosavybę.
- Periodinės užduotys apsaugotos nuo neautorizuotų užklausų.
- Telegram susiejimo tokenai negali būti panaudoti pakartotinai.
- Programinis kodas sėkmingai kompiliuojamas.

## 2. Testavimo metodika

Sistemos testavimas suskirstytas į keturias pagrindines
kategorijas:

1. Vienetiniai testai.
2. Duomenų bazės integraciniai testai.
3. HTTP prieigos kontrolės testai.
4. Statinis tipų tikrinimas ir aplikacijos kompiliavimas.

Vienetiniais testais tikrinamos atskiros programinio
kodo funkcijos, nepriklausomai nuo išorinės infrastruktūros.

Duomenų bazės integraciniais testais tikrinamas faktinis
PostgreSQL prieigos politikų, privilegijų ir SQL funkcijų
veikimas.

HTTP testais tikrinama aplikacijos API maršrutų reakcija
į neautorizuotas užklausas.

Statiniu tipų tikrinimu ir aplikacijos kompiliavimu
tikrinamas programinio kodo suderinamumas su naudojamomis
technologijomis.

## 3. Testavimo aplinka

| Parametras | Reikšmė |
| --- | --- |
| Testavimo data | 2026-11-28 |
| Operacinė sistema | Windows |
| Komandinė aplinka | PowerShell |
| Node.js | 24.18.0 |
| Next.js | 16.4.6 |
| React | 19.2.4 |
| Programavimo kalba | TypeScript |
| Vienetinių testų įrankis | node:test |
| Duomenų bazė | PostgreSQL |
| Geografinis plėtinys | PostGIS |
| DB infrastruktūra | Supabase |
| HTTP testavimo įrankis | curl |
| Lokalus aplikacijos adresas | http://localhost:3000 |
| Git šaka | coursework |

Vienetiniai ir HTTP testai vykdyti lokalioje aplinkoje.

SQL integraciniai testai vykdyti naudojamoje Supabase
duomenų bazėje, pasitelkiant Supabase SQL Editor.

Duomenis modifikuojantys SQL testai vykdyti transakcijose,
kurios užbaigiamos ROLLBACK operacija.

Ateityje rekomenduojama integracinius testus vykdyti
atskiroje testavimo duomenų bazėje.

## 4. Testavimo failų struktūra

```text
pilk/
├── db/
│   └── tests/
│       ├── anonymous-access.sql
│       ├── recommendation-rpc-isolation.sql
│       ├── telegram-token-isolation.sql
│       ├── tenant-isolation-owner.sql
│       ├── tenant-isolation-read.sql
│       └── tenant-isolation-write.sql
├── scripts/
│   └── test-http-security.ps1
└── src/
    └── lib/
        ├── recommendation/
        │   └── recommend.test.ts
        └── security/
            └── cron-auth.test.ts
```

Testavimo failai saugomi kartu su sistemos programiniu
kodu Git versijų kontrolės sistemoje.

Tai leidžia pakartotinai vykdyti testus po programinio
kodo pakeitimų.

## 5. Vienetiniai testai

Vienetiniams testams naudojamas Node.js integruotas
node:test testavimo mechanizmas.

Papildomas išorinis testavimo karkasas nėra reikalingas.

Testai paleidžiami komanda:

```bash
npm test
```

Package.json faile testavimo komanda apibrėžta taip:

```json
{
  "scripts": {
    "test": "node --test src/lib/recommendation/recommend.test.ts src/lib/security/cron-auth.test.ts"
  }
}
```

Iš viso realizuoti 45 automatiniai vienetiniai testai:

- 35 rekomendacijų algoritmo testai.
- 10 periodinių užduočių autentifikacijos testų.

## 6. Rekomendacijų algoritmo testavimas

### 6.1. Testavimo paskirtis

Rekomendacijų algoritmo testais tikrinama:

- Kandidatų atranka ir validacija.
- Skirtingų rekomendavimo režimų veikimas.
- Kriterijų normalizavimas.
- Svertinių įverčių apskaičiavimas.
- Duomenų aktualumo kontrolė.
- Konfigūruojamų parametrų veikimas.
- Deterministinis kandidatų rikiavimas.
- Rekomendacijų rezultatų struktūra.

Testuose naudojami sintetiniai kandidatų duomenys.

Duomenų bazės prisijungimas ir išorinės paslaugos
vienetiniams algoritmo testams nereikalingi.

### 6.2. Testavimo scenarijai

Toliau pateikiami 35 algoritmo testavimo scenarijai.
Identifikatoriai U01–U35 naudojami dokumentacijoje.

| ID | Testavimo scenarijus | Tikėtinas rezultatas | Būsena |
| --- | --- | --- | --- |
| U01 | Tuščias kandidatų sąrašas | Rekomendacija nepateikiama | PASS |
| U02 | Vienas tinkamas kandidatas | Grąžinamas vienintelis kandidatas | PASS |
| U03 | Cheapest režimas | Parenkama pigiausia degalinė | PASS |
| U04 | Vienodos kainos cheapest režime | Parenkama artimesnė degalinė | PASS |
| U05 | Closest režimas | Parenkama artimiausia degalinė | PASS |
| U06 | Vienodi atstumai closest režime | Parenkama pigesnė degalinė | PASS |
| U07 | Best match režimas | Parenkamas geriausias kompromisas | PASS |
| U08 | Vienodos kandidatų kainos | Išvengiama dalybos iš nulio | PASS |
| U09 | Vienodi kandidatų atstumai | Išvengiama dalybos iš nulio | PASS |
| U10 | Kaina pateikta tekstiniu formatu | Kaina tinkamai konvertuojama | PASS |
| U11 | Pradinio sąrašo nemodifikavimas | Įvesties duomenys nepakeičiami | PASS |
| U12 | Pasenę kainų duomenys | Netinkamas kandidatas atmetamas | PASS |
| U13 | Kainos pateikimo laikas ateityje | Kandidatas atmetamas | PASS |
| U14 | Netinkama datos reikšmė | Kandidatas atmetamas | PASS |
| U15 | Tiksliai septynių dienų duomenys | Kandidatas priimamas | PASS |
| U16 | Naujesnių duomenų vertinimas | Pirmenybė teikiama naujesniems duomenims esant kitoms vienodoms sąlygoms | PASS |
| U17 | Pasirinktinis maksimalus duomenų amžius | Taikoma nurodyta aktualumo riba | PASS |
| U18 | Nulinė kaina | Kandidatas atmetamas | PASS |
| U19 | Neigiama kaina | Kandidatas atmetamas | PASS |
| U20 | Nebaigtinė kainos reikšmė | Kandidatas atmetamas | PASS |
| U21 | Netinkama atstumo reikšmė | Kandidatas atmetamas | PASS |
| U22 | Pasirinktiniai kriterijų svoriai | Vertinimas atliekamas pagal konfigūraciją | PASS |
| U23 | Netinkami kriterijų svoriai | Grąžinama konfigūracijos klaida | PASS |
| U24 | Kandidatų rikiavimas | Kandidatai surikiuojami pagal įverčius | PASS |
| U25 | Rekomendacijos paaiškinamumas | Grąžinami kriterijų ir bendras įverčiai | PASS |
| U26 | Vienodi galutiniai įverčiai | Taikomas deterministinis rikiavimas | PASS |
| U27 | Nepateikta kainos data | Kandidatas atmetamas | PASS |
| U28 | Null kainos data | Kandidatas atmetamas | PASS |
| U29 | Tuščia kainos datos reikšmė | Kandidatas atmetamas | PASS |
| U30 | Date tipo kainos data | Data tinkamai apdorojama | PASS |
| U31 | Kainos data lygi atskaitos laikui | Kandidatas priimamas | PASS |
| U32 | Aktualumo riba viršyta viena milisekunde | Kandidatas atmetamas | PASS |
| U33 | Trūkstama data visuose rekomendavimo režimuose | Kandidatas atmetamas visuose režimuose | PASS |
| U34 | Netinkamas atskaitos laikas | Grąžinama konfigūracijos klaida | PASS |
| U35 | Netinkamas maksimalus duomenų amžius | Grąžinama konfigūracijos klaida | PASS |

### 6.3. Ribinių reikšmių testavimas

Ypatingas dėmesys skiriamas duomenų aktualumo
ribinėms reikšmėms.

Numatytoji maksimali duomenų amžiaus riba yra
septynios dienos.

| Duomenų amžius | Tikėtinas rezultatas |
| --- | --- |
| Neigiamas | Kandidatas atmetamas |
| 0 dienų | Kandidatas priimamas |
| 1 diena | Kandidatas priimamas |
| 7 dienos | Kandidatas priimamas |
| 7 dienos ir 1 milisekundė | Kandidatas atmetamas |
| 10 dienų | Kandidatas atmetamas |
| Nepateikta data | Kandidatas atmetamas |
| Netinkama data | Kandidatas atmetamas |

Testuose naudojamas fiksuotas atskaitos laikas:

2026-11-28T12:00:00Z

Tai leidžia užtikrinti, kad testų rezultatai
nepriklausytų nuo jų vykdymo datos.

### 6.4. Testavimo rezultatai

| Rodiklis | Reikšmė |
| --- | ---: |
| Atlikta testų | 35 |
| Sėkmingų testų | 35 |
| Nesėkmingų testų | 0 |
| Sėkmės rodiklis | 100 % |

Testavimo rezultatai patvirtina algoritmo atitiktį
numatytiems ir testuotiems funkciniams scenarijams.

## 7. Periodinių užduočių autentifikacijos testavimas

### 7.1. Testavimo paskirtis

Periodinių užduočių autentifikacijos mechanizmas
realizuotas faile:

src/lib/security/cron-auth.ts

Testavimo tikslas yra patikrinti, ar užklausos
autentifikacija tinkamai atliekama esant teisingai,
neteisingai arba trūkstamai konfigūracijai.

Ypatingas dėmesys skiriamas situacijai, kai serverio
CRON_SECRET aplinkos kintamasis nėra nustatytas.

Tokiu atveju užklausa su Bearer undefined reikšme
negali būti laikoma autorizuota.

### 7.2. Testavimo scenarijai

| ID | Testavimo scenarijus | Tikėtinas rezultatas | Būsena |
| --- | --- | --- | --- |
| C01 | Teisingas Bearer raktas | Užklausa autorizuojama | PASS |
| C02 | Nepateikta Authorization antraštė | Užklausa atmetama | PASS |
| C03 | Neteisingas raktas | Užklausa atmetama | PASS |
| C04 | Nesukonfigūruotas serverio raktas | Užklausa atmetama | PASS |
| C05 | Bearer undefined reikšmė | Užklausa atmetama | PASS |
| C06 | Tuščias serverio raktas | Užklausa atmetama | PASS |
| C07 | Serverio raktas sudarytas iš tarpų | Užklausa atmetama | PASS |
| C08 | Basic autentifikacijos formatas | Užklausa atmetama | PASS |
| C09 | Nepateiktas Bearer prefiksas | Užklausa atmetama | PASS |
| C10 | Vienodo ilgio, bet neteisingas raktas | Užklausa atmetama | PASS |

C01–C10 identifikatoriai naudojami dokumentacijoje.

### 7.3. Testavimo rezultatai

| Rodiklis | Reikšmė |
| --- | ---: |
| Atlikta testų | 10 |
| Sėkmingų testų | 10 |
| Nesėkmingų testų | 0 |
| Sėkmės rodiklis | 100 % |

## 8. Duomenų bazės integraciniai testai

### 8.1. Testavimo metodika

Duomenų bazės integraciniais testais tikrinamas
faktinis PostgreSQL prieigos kontrolės veikimas.

Testuojant naudojamos dvi skirtingos naudotojų tapatybės:

- Naudotojas A – egzistuojančios paieškos taisyklės savininkas.
- Naudotojas B – kitas autentifikuotas naudotojas.

Testavimo metu nustatoma authenticated duomenų bazės
rolė ir atitinkami JWT sesijos identifikatoriai.

Supabase auth.uid() funkcija naudojama testuojamo
naudotojo tapatybei nustatyti.

Anoniminės prieigos testuose naudojama anon rolė.

Testai tikrina duomenų bazės prieigos kontrolę
imituojant skirtingas naudotojų sesijas.

Tai nėra viso Magic Link autentifikacijos proceso
testavimas per naudotojo naršyklę.

### 8.2. Testavimo duomenys

Testavimo metu naudojamoje duomenų bazėje buvo:

| Objektas | Kiekis |
| --- | ---: |
| Registruoti naudotojai | 3 |
| Paieškos taisyklės | 1 |
| Naudotojai su paieškos taisyklėmis | 1 |
| Pranešimų istorijos įrašai | 1 |
| Telegram susiejimo įrašai | 3 |
| Susietos Telegram paskyros | 2 |
| Nesusietos Telegram paskyros | 1 |

Testai priklauso nuo reikalingų duomenų bazės
įrašų egzistavimo.

Rekomendacijų RPC testams papildomai reikalingi
aktualūs kainų duomenys, atitinkantys egzistuojančios
paieškos taisyklės kriterijus.

## 9. Multi-Tenancy skaitymo izoliacijos testavimas

### 9.1. Testavimo paskirtis

Testavimo tikslas yra patikrinti, ar autentifikuoti
naudotojai gali pasiekti tik jiems priklausančius
individualius duomenis.

Naudojami failai:

- db/tests/tenant-isolation-read.sql
- db/tests/tenant-isolation-owner.sql

### 9.2. Naudotojo A testai

| ID | Testavimo scenarijus | Tikėtinas rezultatas | Būsena |
| --- | --- | --- | --- |
| A01 | Savo paieškos taisyklės skaitymas | Įrašas matomas | PASS |
| A02 | Svetimų paieškos taisyklių skaitymas | Svetimi įrašai nematomi | PASS |
| A03 | Svetimų Telegram susiejimų skaitymas | Svetimi įrašai nematomi | PASS |
| A04 | Savo pranešimų istorijos skaitymas | Įrašas matomas | PASS |
| A05 | Savo Telegram susiejimo skaitymas | Įrašas matomas | PASS |

### 9.3. Naudotojo B testai

| ID | Testavimo scenarijus | Tikėtinas rezultatas | Būsena |
| --- | --- | --- | --- |
| B01 | Naudotojo A paieškos taisyklės skaitymas | Įrašas nematomas | PASS |
| B02 | Naudotojo A rekomendacijų RPC iškvietimas | Kandidatai negrąžinami | PASS |
| B03 | Naudotojo A pranešimų istorijos skaitymas | Įrašas nematomas | PASS |
| B04 | Naudotojo A Telegram susiejimo skaitymas | Įrašas nematomas | PASS |

### 9.4. Testavimo rezultatai

| Rodiklis | Reikšmė |
| --- | ---: |
| Unikalūs testavimo scenarijai | 9 |
| Sėkmingi scenarijai | 9 |
| Nesėkmingi scenarijai | 0 |

A01–A03 scenarijai kartojami dviejuose SQL failuose,
todėl bendroje statistikoje skaičiuojami tik vieną kartą.

A02 testo įrodomoji vertė yra ribota, nes testavimo
metu duomenų bazėje egzistavo tik viena paieškos
taisyklė, priklausanti naudotojui A.

Svetimos egzistuojančios paieškos taisyklės
neprieinamumas papildomai patvirtintas B01 testu.

## 10. Multi-Tenancy modifikavimo izoliacijos testavimas

### 10.1. Testavimo paskirtis

Testavimo tikslas yra patikrinti, ar naudotojas
negali modifikuoti kitam naudotojui priklausančių
paieškos taisyklių.

Papildomai tikrinama, ar naudotojas gali atlikti
leistinas operacijas su savo duomenimis.

Testavimo failas:

db/tests/tenant-isolation-write.sql

### 10.2. Testavimo scenarijai

| ID | Testavimo scenarijus | Tikėtinas rezultatas | Būsena |
| --- | --- | --- | --- |
| W01 | Svetimos paieškos taisyklės atnaujinimas | Nepakeičiamas nė vienas įrašas | PASS |
| W02 | Svetimos paieškos taisyklės šalinimas | Nepašalinamas nė vienas įrašas | PASS |
| W03 | Paieškos taisyklės kūrimas kito naudotojo vardu | Operacija atmetama | PASS |
| W04 | Savo paieškos taisyklės kūrimas | Operacija leidžiama | PASS |
| W05 | Savo sukurtos taisyklės skaitymas | Įrašas matomas | PASS |
| W06 | Savo paieškos taisyklės atnaujinimas | Operacija leidžiama | PASS |
| W07 | Savo taisyklės nuosavybės perdavimas kitam naudotojui | Operacija atmetama | PASS |
| W08 | Savo paieškos taisyklės šalinimas | Operacija leidžiama | PASS |

### 10.3. Testavimo transakcijos

Testavimo metu atliekamos duomenų modifikavimo operacijos.

Siekiant išvengti nuolatinių testinių duomenų pakeitimų,
naudojama PostgreSQL transakcija.

Supaprastinta testavimo struktūra:

```sql
BEGIN;

-- Testavimo aplinkos paruošimas.
-- Naudotojo rolės ir tapatybės nustatymas.
-- Testavimo operacijų vykdymas.
-- Rezultatų pateikimas.

ROLLBACK;
```

ROLLBACK operacija atšaukia transakcijos metu atliktus
testinių įrašų pakeitimus.

Visas testavimo failas turi būti vykdomas kaip viena
transakcija.

### 10.4. Testavimo rezultatai

| Rodiklis | Reikšmė |
| --- | ---: |
| Atlikta testų | 8 |
| Sėkmingų testų | 8 |
| Nesėkmingų testų | 0 |

Rezultatai patvirtina testuotų paieškos taisyklių
CRUD operacijų duomenų izoliaciją.

## 11. Anoniminės prieigos testavimas

### 11.1. Testavimo paskirtis

Testavimo tikslas yra patikrinti, ar anoniminiai
naudotojai gali pasiekti viešus sistemos duomenis,
tačiau negali pasiekti individualių naudotojų duomenų.

Testavimo failas:

db/tests/anonymous-access.sql

### 11.2. Testavimo scenarijai

| ID | Testavimo scenarijus | Tikėtinas rezultatas | Būsena |
| --- | --- | --- | --- |
| N01 | Viešų degalinių skaitymas | Duomenys prieinami | PASS |
| N02 | Viešų aktualiausių kainų skaitymas | Duomenys prieinami | PASS |
| N03 | Individualių paieškos taisyklių skaitymas | Duomenys neprieinami | PASS |
| N04 | Telegram susiejimų skaitymas | Duomenys neprieinami | PASS |
| N05 | Pranešimų istorijos skaitymas | Duomenys neprieinami | PASS |
| N06 | Individualios rekomendacijų RPC funkcijos vykdymo teisė | Vykdymo teisė nesuteikta | PASS |
| N07 | Viešos pigiausių degalinių funkcijos vykdymas | Rezultatai grąžinami | PASS |

Privačių duomenų neprieinamumas gali būti realizuojamas
grąžinant tuščią rezultatų sąrašą arba atmetant
užklausą dėl nepakankamų privilegijų.

### 11.3. Testavimo rezultatai

| Rodiklis | Reikšmė |
| --- | ---: |
| Atlikta testų | 7 |
| Sėkmingų testų | 7 |
| Nesėkmingų testų | 0 |

## 12. Rekomendacijų RPC funkcijos testavimas

### 12.1. Testavimo paskirtis

Testuojama kursinio darbo metu sukurta funkcija:

get_alert_candidates_v2(p_alert_id uuid)

Funkcija realizuota naudojant SECURITY DEFINER
mechanizmą, todėl ypač svarbu patikrinti jos
vidinę naudotojo nuosavybės kontrolę.

Testavimo failas:

db/tests/recommendation-rpc-isolation.sql

### 12.2. Testavimo scenarijai

| ID | Testavimo scenarijus | Tikėtinas rezultatas | Būsena |
| --- | --- | --- | --- |
| R01 | Savininkas gauna savo rekomendacijų kandidatus | Grąžinamas bent vienas kandidatas | PASS |
| R02 | Grąžintų kandidatų nuosavybė | Kandidatai priklauso testuojamai taisyklei ir naudotojui | PASS |
| R03 | Kandidatų kainos validacija | Kainos teigiamos ir neviršija tikslinės kainos | PASS |
| R04 | Kandidatų duomenų aktualumas | Duomenys ne senesni nei septynios dienos ir ne ateityje | PASS |
| R05 | Kitas naudotojas kviečia funkciją su svetimu taisyklės ID | Kandidatai negrąžinami | PASS |

### 12.3. Testavimo rezultatai

| Rodiklis | Reikšmė |
| --- | ---: |
| Atlikta testų | 5 |
| Sėkmingų testų | 5 |
| Nesėkmingų testų | 0 |

Testavimo metu naudota egzistuojanti aktyvi benzino 95
paieškos taisyklė.

Taisyklės tikslinė kaina buvo 1.650 EUR/l,
paieškos spindulys – 30 km.

Diagnostinės užklausos metu nustatytas vienas
paieškos kriterijus atitinkantis kandidatas.

Testai patvirtina faktinį tinkamo kandidato grąžinimą
savininkui ir jo neprieinamumą kitam naudotojui.

## 13. Telegram susiejimo tokenų testavimas

### 13.1. Testavimo paskirtis

Testavimo tikslas yra patikrinti, ar Telegram paskyros
susiejimo metu naudojamas tokenas negali būti panaudotas
pakartotinai ir ar susieta paskyra negali būti perrašyta
naudojant atnaujinto webhook SQL susiejimo logiką.

Testavimo failas:

db/tests/telegram-token-isolation.sql

### 13.2. Testavimo scenarijai

| ID | Testavimo scenarijus | Tikėtinas rezultatas | Būsena |
| --- | --- | --- | --- |
| T01 | Nepanaudoto tokeno naudojimas | Susiejimo įrašas atnaujinamas | PASS |
| T02 | Tokeno pakeitimas po susiejimo | Sugeneruojamas naujas tokenas | PASS |
| T03 | Pradinio tokeno pakartotinis naudojimas | Įrašas neatnaujinamas | PASS |
| T04 | Susietos paskyros perrašymas naudojant naują tokeną | Įrašas neatnaujinamas | PASS |
| T05 | Pradinio Telegram pokalbio išsaugojimas | Pirminis pokalbio ID išlieka | PASS |

### 13.3. Testavimo saugumas

Testavimo metu naudojami sintetiniai Telegram
pokalbių identifikatoriai.

Testai vykdomi duomenų bazės transakcijoje,
kuri užbaigiama ROLLBACK operacija.

Tikri Telegram pranešimai testavimo metu nesiunčiami.

Testuojama SQL susiejimo logika, o ne visas
Telegram platformos susiejimo procesas.

### 13.4. Testavimo rezultatai

| Rodiklis | Reikšmė |
| --- | ---: |
| Atlikta testų | 5 |
| Sėkmingų testų | 5 |
| Nesėkmingų testų | 0 |

## 14. HTTP prieigos kontrolės testavimas

### 14.1. Testavimo paskirtis

HTTP testais tikrinamas faktinis apsaugotų Next.js
API maršrutų veikimas lokalioje aplinkoje.

Testuojami šie maršrutai:

- GET /api/notify-alerts
- GET /api/lea-check
- POST /api/telegram-webhook

Testavimo metu siunčiamos neautorizuotos užklausos
ir tikrinamas grąžinamas HTTP statuso kodas.

Visais numatytais neautorizuotos prieigos atvejais
tikimasi HTTP 401 Unauthorized atsakymo.

### 14.2. Testavimo scenarijai

| ID | Maršrutas | Autentifikacija | Tikėtinas kodas | Gautas kodas | Būsena |
| --- | --- | --- | ---: | ---: | --- |
| H01 | notify-alerts | Nepateikta | 401 | 401 | PASS |
| H02 | lea-check | Nepateikta | 401 | 401 | PASS |
| H03 | notify-alerts | Bearer undefined | 401 | 401 | PASS |
| H04 | lea-check | Bearer undefined | 401 | 401 | PASS |
| H05 | telegram-webhook | Nepateikta | 401 | 401 | PASS |
| H06 | telegram-webhook | Neteisingas slaptas raktas | 401 | 401 | PASS |

### 14.3. Rankinis testavimas

Pavyzdinės HTTP užklausos:

```powershell
curl.exe -s -i http://localhost:3000/api/notify-alerts

curl.exe -s -i http://localhost:3000/api/lea-check

curl.exe -s -i -H "Authorization: Bearer undefined" http://localhost:3000/api/notify-alerts

curl.exe -s -i -H "Authorization: Bearer undefined" http://localhost:3000/api/lea-check

curl.exe -s -i -X POST http://localhost:3000/api/telegram-webhook

curl.exe -s -i -X POST -H "x-telegram-bot-api-secret-token: invalid-secret" http://localhost:3000/api/telegram-webhook
```

Periodinių užduočių maršrutai grąžino:

```json
{
  "error": "Unauthorized"
}
```

Telegram webhook maršrutas grąžino:

```json
{
  "ok": false
}
```

Visais atvejais HTTP statuso kodas buvo 401.

### 14.4. Automatizuotas HTTP testavimas

Siekiant užtikrinti testavimo atkuriamumą,
sukurtas PowerShell testavimo skriptas:

scripts/test-http-security.ps1

Skriptas automatiškai siunčia šešias HTTP užklausas,
tikrina grąžinamus statuso kodus ir pateikia rezultatus.

Jeigu bent vienas testas nesėkmingas, skriptas
užbaigiamas klaidos kodu 1.

Jeigu visi testai sėkmingi, skriptas užbaigiamas
kodu 0.

Pirmame terminale paleidžiama aplikacija:

```bash
npm run dev
```

Antrame terminale paleidžiamas testavimo skriptas:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/test-http-security.ps1
```

### 14.5. Faktinė testavimo išvestis

```text
H01 - Notify without authorization: PASS
H02 - LEA without authorization: PASS
H03 - Notify Bearer undefined: PASS
H04 - LEA Bearer undefined: PASS
H05 - Telegram without authorization: PASS
H06 - Telegram invalid secret: PASS

Passed: 6
Failed: 0
Total: 6
```

Rankinio ir automatizuoto HTTP testavimo rezultatai
sutapo.

Pakartotinai vykdyti scenarijai bendroje testavimo
statistikoje papildomai neskaičiuojami.

## 15. Statinis TypeScript tipų tikrinimas

Programinio kodo tipų suderinamumui patikrinti
naudojama TypeScript kompiliatoriaus komanda:

```bash
npx tsc --noEmit
```

Komanda tikrina programinio kodo tipus,
negeneruodama JavaScript išvesties failų.

Testavimo metu TypeScript klaidų nenustatyta.

Rezultatas: PASS.

## 16. Produkcinės versijos kompiliavimas

Aplikacijos kompiliavimui naudojama komanda:

```bash
npm run build
```

Kompiliavimo metu atliekamas:

- Programinio kodo transformavimas.
- Aplikacijos modulių kompiliavimas.
- TypeScript tipų tikrinimas.
- Puslapių duomenų surinkimas.
- Statinių puslapių generavimas.
- Aplikacijos maršrutų paruošimas.

Paskutinio užfiksuoto kompiliavimo metu:

| Rodiklis | Rezultatas |
| --- | --- |
| Next.js versija | 16.4.6 |
| Kompiliavimo mechanizmas | Turbopack |
| Programinio kodo kompiliavimas | Sėkmingas |
| TypeScript tikrinimas | Sėkmingas |
| Statinių puslapių generavimas | 15/15 |
| Kompiliavimo klaidos | Nenustatytos |

Rezultatas: PASS.

Sėkmingas build procesas patvirtina aplikacijos
kompiliavimo galimybę, tačiau savaime nepatvirtina
visų išorinių integracijų veikimo produkcinėje aplinkoje.

## 17. Bendrieji testavimo rezultatai

2026-11-28 atlikti 85 unikalūs dokumentuoti
testavimo scenarijai.

| Testavimo kategorija | Atlikta | Sėkminga | Nesėkminga |
| --- | ---: | ---: | ---: |
| Rekomendacijų algoritmas | 35 | 35 | 0 |
| CRON autentifikacija | 10 | 10 | 0 |
| Multi-Tenancy skaitymo izoliacija | 9 | 9 | 0 |
| Multi-Tenancy modifikavimo izoliacija | 8 | 8 | 0 |
| Anoniminė prieiga | 7 | 7 | 0 |
| Rekomendacijų RPC funkcijos | 5 | 5 | 0 |
| Telegram tokenų apsauga | 5 | 5 | 0 |
| HTTP prieigos kontrolė | 6 | 6 | 0 |
| Iš viso | 85 | 85 | 0 |

Pagal testavimo tipą:

| Testavimo tipas | Scenarijų skaičius |
| --- | ---: |
| Automatiniai vienetiniai testai | 45 |
| SQL integraciniai testai | 34 |
| HTTP prieigos kontrolės testai | 6 |
| Iš viso | 85 |

Testavimo scenarijų sėkmės rodiklis:

$$
R=\frac{N_{\mathrm{passed}}}{N_{\mathrm{total}}}\times100
$$

$$
R=\frac{85}{85}\times100=100\%
$$

Papildomai sėkmingai atliktas TypeScript tipų
tikrinimas ir produkcinės versijos kompiliavimas.

Šios dvi patikros nėra įtraukiamos į 85 testavimo
scenarijų skaičių.

100 procentų testavimo scenarijų sėkmės rodiklis
nereiškia 100 procentų programinio kodo padengimo
testais arba absoliutaus sistemos saugumo.

## 18. Testavimo metu nustatyti ir pašalinti trūkumai

| Trūkumas | Realizuotas sprendimas |
| --- | --- |
| Pasenusios kainos pigiausių degalinių rezultatuose | Įtraukta septynių dienų aktualumo riba |
| Dubliuojamas rekomendacijų algoritmas | Sukurtas centralizuotas modulis |
| Trūkstama kainos data galėjo būti toleruojama | Kainos data padaryta privaloma |
| Nepakankama kandidatų validacija | Įtrauktos kainos, atstumo ir datos patikros |
| Perteklinės aplikacijos DB privilegijos | Apribotos nereikalingos privilegijos |
| Galimybė tiesiogiai pateikti Telegram susiejimo laukus | Apribotos INSERT privilegijos |
| Pakartotinai naudojami Telegram tokenai | Atominis susiejimas ir tokeno pakeitimas |
| Nesukonfigūruoto CRON rakto autentifikacijos rizika | Centralizuota autentifikacijos validacija |
| Neatskirtas LEA administracinių pranešimų gavėjas | Įtrauktas LEA_ADMIN_CHAT_ID parametras |

Dalis šių trūkumų nustatyta analizuojant pradinį
programinį kodą ir duomenų bazės konfigūraciją.

Jų pašalinimas tikrintas atitinkamais testavimo
scenarijais arba programinio kodo peržiūra.

## 19. Testavimo atkuriamumas

Norint pakartoti vienetinius testus:

```bash
npm ci
npm test
```

Norint patikrinti programinio kodo tipus:

```bash
npx tsc --noEmit
```

Norint patikrinti aplikacijos kompiliavimą:

```bash
npm run build
```

Norint pakartoti HTTP testus:

```bash
npm run dev
```

Atskirame PowerShell terminale:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/test-http-security.ps1
```

Norint pakartoti SQL integracinius testus,
reikalinga tinkamai sukonfigūruota PostgreSQL
duomenų bazė su Supabase autentifikacijos infrastruktūra.

Testavimo aplinkoje turi būti:

- Bent du skirtingi naudotojai.
- Bent viena egzistuojanti paieškos taisyklė.
- Taisyklės savininkui priklausantis pranešimo įrašas.
- Telegram susiejimo įrašai.
- Bent vienas nesusietas Telegram įrašas.
- Bent vienas aktualus rekomendacijų kandidatas.

Prieš vykdant SQL testus būtina patikrinti,
ar pritaikytos reikalingos duomenų bazės migracijos.

Duomenis modifikuojantys testai turi būti vykdomi
kaip pilnos transakcijos, užbaigiamos ROLLBACK.

SQL testavimo failų vykdymui rekomenduojama naudoti
atskirą testavimo duomenų bazę.

## 20. Testavimo apribojimai

Atliktas testavimas apima pagrindinius kursinio
darbo metu realizuotus algoritmo ir prieigos
kontrolės patobulinimus.

Tačiau išlieka šie apribojimai:

- Nebuvo atliktas pilnas naršyklės E2E testavimas.
- Nebuvo testuojamas visas Magic Link prisijungimo procesas.
- Nebuvo patikrintas realus Telegram pranešimų pristatymas.
- Nebuvo atliktas pilnas autorizuotų CRON užklausų
  vykdymo testavimas.
- Nebuvo išsamiai testuojama Telegram webhook teigiama
  susiejimo eiga per tikrą Telegram platformą.
- Nebuvo atliktas sistemos apkrovos testavimas.
- Nebuvo atliktas algoritmų našumo palyginimas.
- Nebuvo matuojamas programinio kodo padengimas testais.
- Nebuvo atliktas nepriklausomas saugumo auditas.
- PostGIS sisteminių objektų privilegijų apribojimas
  nėra visiškai išspręstas.
- Lygiagrečių pranešimų siuntimo operacijų dubliavimo
  scenarijai nebuvo išsamiai testuojami.
- SQL integraciniai testai priklauso nuo duomenų
  bazėje esančių įrašų.
- Rekomendacijų RPC testai priklauso nuo kainų
  duomenų aktualumo.
- Importuotų LEA kainų atitiktis pirminiam šaltiniui
  nebuvo išsamiai audituota.
- Atnaujintos aplikacijos veikimas produkcinėje
  Vercel aplinkoje dar nepatikrintas.
- Ankstesnės aplikacijos versijos suderinamumas su
  jau pakeistomis DB privilegijomis nėra visiškai
  patvirtintas.

Todėl testavimo rezultatai vertinami kaip konkrečių
funkcinių ir saugumo scenarijų patvirtinimas,
o ne absoliuti sistemos kokybės garantija.

## 21. Tolesnio testavimo kryptys

Ateityje rekomenduojama:

- Sukurti izoliuotą testavimo duomenų bazę.
- Automatizuoti SQL integracinių testų vykdymą.
- Sukurti sintetinių testinių duomenų generavimo mechanizmą.
- Integruoti testavimą į CI/CD procesą.
- Realizuoti naršyklės E2E testus.
- Testuoti teigiamus autentifikuotų API užklausų scenarijus.
- Testuoti Telegram integraciją naudojant imitacinius atsakymus.
- Patikrinti lygiagrečių užduočių vykdymą.
- Atlikti sistemos apkrovos testavimą.
- Matuoti programinio kodo padengimą testais.
- Atlikti rekomendacijų algoritmo jautrumo analizę.
- Atlikti išsamų sistemos saugumo auditą.

## 22. Testavimo išvados

Kursinio darbo metu realizuoti ir sėkmingai
įvykdyti 85 unikalūs testavimo scenarijai.

Vienetiniais testais patikrintas rekomendacijų
algoritmo veikimas, kandidatų validacija ir
periodinių užduočių autentifikacijos mechanizmas.

Duomenų bazės integraciniais testais patikrinta
naudotojų duomenų izoliacija, anoniminės prieigos
apribojimai, rekomendacijų RPC funkcijų nuosavybės
kontrolė ir Telegram susiejimo tokenų apsauga.

HTTP testais patvirtinta, kad testuotos neautorizuotos
užklausos į apsaugotus API maršrutus atmetamos
grąžinant HTTP 401 statuso kodą.

TypeScript tipų tikrinimas ir produkcinės aplikacijos
kompiliavimas atlikti sėkmingai.

Gauti rezultatai patvirtina, kad kursinio darbo
metu realizuoti patobulinimai atitinka testuotus
funkcinius ir prieigos kontrolės reikalavimus.

## 23. Susijusi dokumentacija

- [Projekto aprašymas](../README.md)
- [Sistemos architektūra](ARCHITECTURE.md)
- [Rekomendacijų algoritmas](RECOMMENDATION.md)
## 24. Rankinis funkcinis sistemos testavimas

### 24.1. Testavimo aplinka

Testavimo data: 2026-11-28.

| Parametras | Reikšmė |
|---|---|
| Aplikacijos aplinka | Lokali |
| Operacinė sistema | Windows |
| Naršyklė | Google Chrome |
| Next.js | 16.4.6 |
| Duomenų bazė | Supabase PostgreSQL |
| Testavimo paskyros | Dvi atskiros paskyros |
| Duomenys | Realūs degalinių ir kuro kainų duomenys |

### 24.2. Funkciniai testavimo scenarijai

| ID | Testavimo scenarijus | Rezultatas |
|---|---|---|
| F01 | Prisijungimas prie sistemos | PASS |
| F02 | Esamų alertų atvaizdavimas | PASS |
| F03 | Naujo alerto sukūrimas | PASS |
| F04 | Pigiausios degalinės rekomendacijos atvaizdavimas | PASS |
| F05 | Artimiausios degalinės rekomendacijos atvaizdavimas | PASS |
| F06 | Best match rekomendacijos atvaizdavimas | PASS |
| F07 | Kriterijų svorių ir įverčių atvaizdavimas | PASS |
| F08 | Bendro rekomendacijos įverčio matematinė patikra | PASS |
| F09 | Tinkamų degalinių nebuvimo apdorojimas | PASS |
| F10 | Alerto pristabdymas | PASS |
| F11 | Pakartotinis alerto įjungimas | PASS |
| F12 | Realus Telegram pranešimo gavimas | PASS |
| F13 | Antros paskyros prisijungimas | PASS |
| F14 | Antroje paskyroje nematomi pirmos paskyros alertai | PASS |
| F15 | Naujo alerto sukūrimas antroje paskyroje | PASS |
| F16 | Pirmoje paskyroje nematomi antros paskyros alertai | PASS |
| F17 | Rekomendacijos atvaizdavimas be Telegram susiejimo | Atskirai nepatvirtinta |

### 24.3. Multi-Tenancy funkcinis testavimas

Testavimo metu naudotos dvi atskiros autentifikuotos
naudotojų paskyros skirtingose naršyklės sesijose.

Pirmoji paskyra atidaryta įprastame naršyklės lange,
antroji – privačiame naršyklės lange.

Abiejose paskyrose sukurti individualūs alertai.
Patikrinta, kad naudotojai nemato vienas kito alertų.

Šis testavimas papildo anksčiau atliktus duomenų bazės
skaitymo ir modifikavimo izoliacijos testus.

### 24.4. Galutinė techninė patikra

Po rekomendacijų atvaizdavimo funkcionalumo realizacijos
pakartotinai atliktos techninės patikros.

| Patikra | Rezultatas |
|---|---|
| npm test | 45/45 PASS |
| npx tsc --noEmit | 0 klaidų |
| npm run build | PASS |
| Statinių puslapių generavimas | 15/15 |
| npm audit | 0 aptiktų pažeidžiamumų |
| git diff --check | Klaidų nenustatyta |

### 24.5. Atnaujinta testavimo suvestinė

| Testavimo kategorija | Scenarijų skaičius |
|---|---:|
| Rekomendacijų algoritmo vienetiniai testai | 35 |
| CRON autentifikacijos vienetiniai testai | 10 |
| Multi-Tenancy skaitymo izoliacija | 9 |
| Multi-Tenancy modifikavimo izoliacija | 8 |
| Anoniminės prieigos testai | 7 |
| Rekomendacijų RPC testai | 5 |
| Telegram tokenų testai | 5 |
| HTTP prieigos kontrolės testai | 6 |
| Rankiniai funkciniai testai | 17 |
| Iš viso | 102 |

Iš 102 dokumentuotų scenarijų 101 patvirtintas,
o vieno scenarijaus rezultatas atskirai neužfiksuotas.

Pakartotiniai tų pačių testų paleidimai nėra skaičiuojami
kaip nauji testavimo scenarijai.

### 24.6. Likę apribojimai

Rankinis funkcinis testavimas atliktas lokalioje aplinkoje,
naudojant veikiančią Supabase duomenų bazę.

Patvirtintas realus Telegram pranešimo pristatymas sukūrus
alertą, tačiau periodinių CRON užduočių veikimas produkcinėje
aplinkoje šio testavimo metu nebuvo patikrintas.

npm audit rezultatas neįrodo absoliutaus sistemos saugumo.

Anksčiau atskleistas Telegram boto tokenas pašalintas iš
publikuojamos Git istorijos, tačiau jo nepakeitus išlieka
neteisėto panaudojimo rizika.

Automatinis degalų kainų atnaujinimas neatkurtas.
Demonstracijos rezultatai priklauso nuo duomenų aktualumo.

---

## III etapo testavimas

Bandymo data: 2026-12-03.

III etape papildomai testuojamos naudotojų rolės,
individuali konfigūracija, REST API ir konteinerizuota
aplikacijos vykdymo aplinka.

### Automatiniai testai

Testavimo komanda:

```bash
npm test
```

| Testavimo modulis | Testų skaičius | Sėkmingi |
| --- | ---: | ---: |
| Rekomendacijų algoritmas | 35 | 35 |
| CRON autentifikacija | 10 | 10 |
| Naudotojų rolės | 10 | 10 |
| Individualių svorių validacija | 13 | 13 |
| Iš viso | 68 | 68 |

Visi II etapo automatiniai testai išliko sėkmingi.

Nauji testavimo failai:

- src/lib/auth/roles.test.ts
- src/lib/preferences/weights.test.ts

### Individualių nustatymų testavimas

Individualių kriterijų svorių validacija tikrina:

- Numatytąsias reikšmes.
- Individualias reikšmes.
- Kraštines reikšmes nuo 0 iki 100.
- Neigiamų reikšmių atmetimą.
- Trupmeninių reikšmių atmetimą.
- Netinkamos svorių sumos atmetimą.
- Procentinių reikšmių konvertavimą algoritmui.
- Individualių naudotojų konfigūracijų nepriklausomumą.

Praktinio testavimo metu patvirtintas nustatymų
išsaugojimas ir jų išlikimas perkrovus puslapį.

### Individualių nustatymų izoliacija

Testavimo failas:

db/tests/preferences-isolation.sql

| ID | Scenarijus | Rezultatas |
| --- | --- | --- |
| P01 | Savų nustatymų skaitymas | PASS |
| P02 | Svetimų nustatymų skaitymo blokavimas | PASS |
| P03 | Svetimų nustatymų keitimo blokavimas | PASS |
| P04 | Savų nustatymų keitimas | PASS |

Rezultatas: 4/4 sėkmingi testai.

Testai vykdomi Supabase SQL Editor aplinkoje,
naudojant dviejų testavimo paskyrų identifikatorius.

Testavimo transakcija užbaigiama ROLLBACK operacija.

### Naudotojų rolių testavimas

| ID | Scenarijus | Laukiamas rezultatas | Faktinis rezultatas |
| --- | --- | --- | --- |
| A01 | Neautentifikuota administracinė užklausa | HTTP 401 | PASS |
| A02 | Įprasto naudotojo administracinė užklausa | HTTP 403 | PASS |
| A03 | Administratoriaus užklausa be importuojamo failo, pateikus tinkamą ADMIN_SECRET | HTTP 400 | PASS |

Trečiasis scenarijus patvirtina, kad administratorius
praėjo autentifikacijos ir autorizacijos patikras.

Realus importavimas šio bandymo metu nevykdytas.

### Stateless REST API testavimas

Testuojamas maršrutas: /api/preferences.

| ID | Scenarijus | Laukiamas rezultatas | Faktinis rezultatas |
| --- | --- | --- | --- |
| T01 | Autentifikuotas GET | HTTP 200 | PASS |
| T02 | Autentifikuotas PUT | HTTP 200 | PASS |
| T03 | Netinkama svorių suma | HTTP 400 | PASS |
| T04 | Svetimo user_id perdavimas | HTTP 400 | PASS |
| T05 | Neautentifikuotas GET | HTTP 401 | PASS |
| T06 | Serverio perkrovimas | Nustatymai išlieka | PASS |

Rezultatas: 6/6 sėkmingi praktiniai scenarijai.

Testai atlikti naršyklės Developer Tools aplinkoje.
Rezultatai užfiksuoti pagal praktinio testavimo patvirtinimą.

T06 scenarijus patvirtina duomenų išlikimą,
o stateless architektūros principas papildomai
pagrindžiamas API realizacija.

### Docker konteinerizacijos testavimas

Paleidimo komanda:

```bash
docker compose --env-file .env.local up --build
```

| Patikrinimas | Faktinis rezultatas |
| --- | --- |
| Docker Engine | Veikia |
| Docker Compose | Veikia |
| Priklausomybių diegimas | PASS |
| Next.js production build | PASS |
| Docker image sukūrimas | PASS |
| Konteinerio paleidimas | PASS |
| Node.js versija | v24.18.0 |
| Konteinerio naudotojas | node |
| Konteinerio būsena | Up |
| Aplikacijos portas | 3000 |

Docker image sukūrimo trukmė: 84,8 sekundės.

Next.js serverio pasiruošimo trukmė: 158 ms.

Papildomos patikrinimo komandos:

```bash
docker ps
docker exec pilkura-web node --version
docker exec pilkura-web whoami
```

### III etapo rezultatų suvestinė

| Testavimo kategorija | Atlikta | Sėkminga |
| --- | ---: | ---: |
| Automatiniai testai | 68 | 68 |
| Individualių nustatymų SQL izoliacijos testai | 4 | 4 |
| Administracinio API praktiniai scenarijai | 3 | 3 |
| REST API praktiniai scenarijai | 6 | 6 |
| Iš viso | 81 | 81 |

Ši suvestinė apima III etape vykdytus automatinius
ir nurodytus praktinius testavimo scenarijus.
Docker techniniai patikrinimai skaičiuojami atskirai.

### Papildomai reikalingi patikrinimai


- Telegram pranešimų veikimas su individualiais svoriais.
- Dviejų naudotojų rekomendacijų palyginimas
  naudojant identiškus kandidatus.
- III etapo versijos diegimo debesijoje patikrinimas.

### Išvada

III etape realizuotos funkcijos nepablogino
automatiniuose testuose tikrinamo pagrindinio
rekomendacijų algoritmo veikimo.

Individualių nustatymų izoliacija, naudotojų rolės
ir REST API veikimas patvirtinti testuotomis sąlygomis.

Aplikacija sėkmingai sukompiliuota ir paleista
Docker konteineryje.

Išsamus saugumo kokybės atributo įvertinimas
pateikiamas QUALITY_ATTRIBUTES.md dokumente.

## Galutinis Docker funkcinis testavimas

Bandymo data: 2026-12-03.

| ID | Scenarijus | Rezultatas |
| --- | --- | --- |
| D01 | Pagrindinio puslapio užkrovimas | PASS |
| D02 | Naudotojo autentifikacija | PASS |
| D03 | Esamų alertų atvaizdavimas | PASS |
| D04 | Individualių svorių keitimas | PASS |
| D05 | Nustatymų išlikimas perkrovus puslapį | PASS |
| D06 | Administratoriaus puslapio pasiekiamumas | PASS |
| D07 | Atsijungimas nuo paskyros | PASS |

Rezultatas: 7/7 sėkmingi funkciniai testai.

### Aptikta ir ištaisyta problema

Pirminio testavimo metu autentifikacijos callback
nukreipdavo naudotoją į vidinį Docker serverio
adresą 0.0.0.0:3000.

Pataisytas failas:

src/app/auth/callback/route.ts

Po pataisymo Docker image sukurtas iš naujo.
Prisijungimas pakartotinai patikrintas sėkmingai.

Papildomai apribotas callback next parametras.

Prisijungimas produkcinėje Vercel aplinkoje
po šio pakeitimo dar nepatikrintas.
## LEA CSV modulio testavimas

Bandymo data: 2026-12-03.

| Testavimo kategorija | Rezultatas |
| --- | --- |
| Naujausios datos nustatymas | PASS |
| Istoriniu kainu atskyrimas | PASS |
| Degalu tipu grupavimas | PASS |
| Netinkamu kainu atmetimas | PASS |
| Nepalaikomu degalu tipu atmetimas | PASS |
| Trukstamos antrastes aptikimas | PASS |
| Netinkamos datos aptikimas | PASS |
| Tusciu kainu aptikimas | PASS |
| UTF-8 BOM ir CRLF palaikymas | PASS |
| Pasenusiu kainu nenaudojimas | PASS |
| Pasikartojanciu eiluciu grupavimas | PASS |
| Narsykles ir serverio suderinamumas | PASS |

CSV modulio testai: 12/12 PASS.

Bendras automatiniu testu rezultatas: 80/80 PASS.

Praktinis importavimas Docker aplinkoje: PASS.
Importuota 1995 kainu irasu, data 2026-12-03.

Failo dydis sumazintas nuo 33.99 MB iki 196.4 KB
(99.42 procento).

