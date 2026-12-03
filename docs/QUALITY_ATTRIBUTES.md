# pilKura – kokybės atributų patikrinimas

## 1. Pagrindinis kokybės atributas – saugumas

### 1.1. Kokybės atributo pasirinkimas

I kursinio darbo etape pagrindiniu kokybės atributu buvo pasirinktas naudojamumas. III etape pagrindinis atributas pakeistas į saugumą, atsižvelgiant į galutinę sistemos architektūrą ir Multi-Tenancy funkcionalumą.

Kadangi sistema naudojasi keli naudotojai, būtina užtikrinti, kad vienas naudotojas negalėtų pasiekti ar modifikuoti kitam naudotojui priklausančių duomenų. Taip pat būtina apriboti administracinių funkcijų prieinamumą.

Saugumas pasirinktas dėl tiesioginės jo svarbos SaaS architektūrai ir galimybės objektyviai patikrinti realizuotus prieigos kontrolės mechanizmus.

### 1.2. Įgyvendinti projektavimo sprendimai

- Naudotojų autentifikacija naudojant Supabase Auth.
- Duomenų izoliacija naudojant PostgreSQL Row-Level Security (RLS).
- Naudotojų identifikavimas serverio lygmeniu.
- Naudotojo ir administratoriaus rolės.
- Administracinių API maršrutų apsauga.
- Individualių rekomendacijų nustatymų izoliacija.
- CRON užklausų autentifikacija.
- Telegram webhook autentifikacija.
- Vienkartiniai Telegram paskyros susiejimo tokenai.
- Slaptų aplinkos kintamųjų atskyrimas nuo programinio kodo.
- Aplikacijos vykdymas Docker konteineryje neprivilegijuoto naudotojo teisėmis.

### 1.3. Realizacijos vietos programiniame kode

| Failas | Atsakomybė |
| --- | --- |
| src/lib/auth/roles.ts | Naudotojo rolės nustatymas |
| src/proxy.ts | Apsaugotų puslapių prieigos kontrolė |
| src/app/api/admin/import/route.ts | Administracinio API autorizacija |
| src/app/api/preferences/route.ts | Autentifikuotas nustatymų REST API |
| src/lib/preferences/server.ts | Individualių nustatymų skaitymas ir išsaugojimas |
| db/migrations/user-preferences.sql | Individualių nustatymų RLS politikos |
| db/migrations/security-hardening.sql | Duomenų bazės privilegijų apribojimas |
| db/migrations/alert-candidates-v2.sql | Rekomendacijų kandidatų nuosavybės kontrolė |
| src/lib/security/cron-auth.ts | Periodinių užklausų autentifikacija |
| Dockerfile | Neprivilegijuoto naudotojo vykdymo aplinka |
| .dockerignore | Slaptų konfigūracijos failų neįtraukimas į Docker image |

## 2. Sėkmės kriterijai

- Neautentifikuotas naudotojas negali pasiekti asmeninių nustatymų API.
- Naudotojas negali perskaityti ar modifikuoti svetimų individualių nustatymų.
- Įprastas naudotojas negali atlikti administracinio importavimo.
- Netinkamai autentifikuotos periodinės užklausos atmetamos.
- Individualių nustatymų API neleidžia perduoti kito naudotojo identifikatoriaus.
- Visi pasirinkti prieigos kontrolės testai turi būti sėkmingi.

## 3. Bandymo aplinka

Bandymo data: 2026-12-03.

- Windows operacinė sistema.
- Node.js 24.18.0.
- Next.js 16.4.6.
- Supabase PostgreSQL duomenų bazė.
- Dvi atskiros autentifikuotų naudotojų paskyros.
- Administratoriaus ir įprasto naudotojo rolės.
- Naršyklės įprastas ir privatus langai.

## 4. Pakartojami bandymai

### 4.1. Automatinių testų vykdymas

Projekto pagrindiniame kataloge vykdoma komanda:

`npm test`

Saugumo atributui tiesiogiai priskiriami šie testavimo failai:

- src/lib/auth/roles.test.ts
- src/lib/security/cron-auth.test.ts

Naudotojų rolių testai tikrina administratoriaus identifikavimą, įprasto naudotojo rolę ir netinkamos konfigūracijos atvejus.

CRON autentifikacijos testai tikrina teisingus, neteisingus, nepateiktus ir netinkamai suformuotus autentifikacijos duomenis.

### 4.2. Individualių nustatymų izoliacija

Naudojamas failas:

`db/tests/preferences-isolation.sql`

Prieš vykdant testą paruošiamos dvi naudotojų paskyros, turinčios individualių nustatymų įrašus. SQL faile nurodomi šių paskyrų identifikatoriai.

Testas vykdomas Supabase SQL Editor aplinkoje, imituojant autentifikuoto naudotojo duomenų bazės kontekstą.

Testavimo transakcija užbaigiama ROLLBACK operacija, todėl testavimo metu atlikti duomenų pakeitimai neišsaugomi.

| Testas | Laukiamas rezultatas | Faktinis rezultatas |
| --- | --- | --- |
| P01 – savų nustatymų skaitymas | Leidžiama | true |
| P02 – svetimų nustatymų skaitymas | Blokuojama | true |
| P03 – svetimų nustatymų keitimas | Blokuojama | true |
| P04 – savų nustatymų keitimas | Leidžiama | true |

### 4.3. REST API prieigos kontrolė

Paleidžiama aplikacija ir prisijungiama prie testavimo paskyros.

Naršyklės Developer Tools Console aplinkoje vykdomos GET ir PUT užklausos į /api/preferences.

| Bandymas | Laukiamas rezultatas | Faktinis rezultatas |
| --- | --- | --- |
| Autentifikuotas GET | HTTP 200 | HTTP 200 |
| Autentifikuotas PUT su tinkamais svoriais | HTTP 200 | HTTP 200 |
| Netinkama svorių suma | HTTP 400 | HTTP 400 |
| Papildomas user_id laukas | HTTP 400 | HTTP 400 |
| Neautentifikuotas GET | HTTP 401 | HTTP 401 |
| Serverio perkrovimas | Nustatymai išlieka | Nustatymai išliko |

Rezultatai užfiksuoti atliekant praktinį testavimą. Atskirai automatizuotas šių HTTP scenarijų testavimo skriptas nesukurtas.

### 4.4. Administracinės prieigos kontrolė

Administracinio importavimo API tikrinamas naudojant skirtingas naudotojų roles.

| Naudotojas | Laukiamas rezultatas | Faktinis rezultatas |
| --- | --- | --- |
| Neautentifikuotas naudotojas | HTTP 401 | HTTP 401 |
| Įprastas naudotojas | HTTP 403 | HTTP 403 |
| Administratorius su tinkamu ADMIN_SECRET, nepateikus failo | HTTP 400 | HTTP 400 |

Administratoriaus atveju HTTP 400 atsakymas parodo, kad užklausa praėjo autentifikacijos ir autorizacijos patikras bei pasiekė failo validacijos etapą.

Testavimo metu realus degalų kainų importavimas nebuvo vykdomas, siekiant išvengti nereikalingo produkcinės duomenų bazės modifikavimo.

## 5. Faktiniai rezultatai

| Testavimo kategorija | Atlikta | Sėkminga |
| --- | ---: | ---: |
| Naudotojų rolių automatiniai testai | 10 | 10 |
| CRON autentifikacijos automatiniai testai | 10 | 10 |
| Individualių nustatymų RLS testai | 4 | 4 |
| REST API saugumo scenarijai | 2 | 2 |
| Administracinio API prieigos scenarijai | 3 | 3 |
| Iš viso | 29 | 29 |

REST API saugumo scenarijams priskiriamas svetimo naudotojo identifikatoriaus perdavimo atmetimas ir neautentifikuotos prieigos blokavimas. Likę keturi REST API scenarijai vertina funkcionalumą, duomenų validaciją ir duomenų išlikimą.

Bendras visų III etapo automatinių testų rezultatas: 68 sėkmingi testai iš 68.

## 6. Sėkmės kriterijų įvertinimas

| Sėkmės kriterijus | Faktinis rezultatas | Išvada |
| --- | --- | --- |
| Visi pasirinkti prieigos kontrolės scenarijai sėkmingi | 29/29 | Pasiekta |
| Svetimų nustatymų skaitymas ir keitimas blokuojamas | P02 ir P03 sėkmingi | Pasiekta |
| Administracinė prieiga ribojama pagal rolę | HTTP 401 ir 403 neturint teisių | Pasiekta |
| Neautentifikuota nustatymų API prieiga blokuojama | HTTP 401 | Pasiekta |
| Svetimo naudotojo identifikatorius atmetamas | HTTP 400 | Pasiekta |

## 7. Apribojimai

Atlikti testai neįrodo absoliutaus sistemos saugumo.

Administratoriaus rolė nustatoma pagal aplinkos kintamąjį ADMIN_EMAIL. Dinaminis kelių administratorių rolių valdymas nerealizuotas.

Administracinio importavimo užklausų dažnio ribojimas naudoja serverio proceso atmintį.

Kai kurios serverio operacijos naudoja privilegijuotą PostgreSQL prisijungimą, todėl jų saugumas priklauso nuo serverio kodo ir infrastruktūros konfigūracijos.

Neatliktas išsamus įsilaužimo testavimas, apkrovos testavimas ir visų galimų saugumo pažeidimų analizė.

REST API ir administracinės prieigos praktinių bandymų rezultatai užfiksuoti pagal testuotojo patvirtinimą.

Naudojamumo kaip papildomo kokybės atributo bandymai dar neatlikti.

## 8. Išvada

Atlikti bandymai patvirtino, kad pasirinktuose testavimo scenarijuose sistema tinkamai autentifikuoja naudotojus, riboja administracinę prieigą ir izoliuoja individualius naudotojų nustatymus.

Visi 29 pasirinkti saugumo testavimo scenarijai buvo sėkmingi. Remiantis šiais rezultatais, nustatyti saugumo atributo sėkmės kriterijai pasiekti testuotomis sąlygomis.