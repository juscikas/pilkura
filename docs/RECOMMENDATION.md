# pilKura – daugiakriteris rekomendacijų algoritmas

## 1. Algoritmo paskirtis

pilKura rekomendacijų algoritmo paskirtis yra parinkti
naudotojo individualius poreikius geriausiai atitinkančią
degalinę iš tinkamų rekomendacijų kandidatų sąrašo.

Degalinės tinkamumas priklauso ne tik nuo degalų kainos,
bet ir nuo geografinio atstumo bei kainos duomenų aktualumo.

Pigiausia degalinė nebūtinai yra optimaliausias pasirinkimas,
jeigu ji yra gerokai toliau nuo naudotojo pasirinktos vietos.

Taip pat mažesnė degalų kaina gali būti nepatikima,
jeigu jos duomenys ilgą laiką nebuvo atnaujinti.

Siekiant įvertinti šiuos veiksnius, sistemoje naudojamas
daugiakriteris svertinio vertinimo algoritmas.

## 2. Pradinės realizacijos analizė

Pradinėje pilKura sistemos versijoje jau buvo realizuoti
trys rekomendavimo režimai:

- cheapest;
- closest;
- best_match.

Pradiniame best_match režime buvo naudojami du kriterijai:
degalų kaina ir geografinis atstumas.

Abiem kriterijams buvo suteikiama vienoda svarba.

Rekomendacijų parinkimo logika buvo dubliuojama trijuose
sistemos komponentuose:

- src/app/alerts/actions.ts
- src/app/api/notify-alerts/route.ts
- notify/notify-alerts.js

Tokia realizacija turėjo šiuos trūkumus:

- Programinio kodo dubliavimas.
- Sudėtingesnis algoritmo palaikymas.
- Galimi skirtingų realizacijų neatitikimai.
- Kainų duomenų aktualumo kriterijaus nebuvimas.
- Ribotos algoritmo konfigūravimo galimybės.
- Atskiro automatizuoto algoritmo testavimo nebuvimas.
- Atskirų kriterijų įverčių nepateikimas.

Kursinio darbo metu rekomendacijų algoritmas buvo
centralizuotas ir papildytas naujais vertinimo bei
validavimo mechanizmais.

## 3. Patobulintos realizacijos struktūra

Rekomendacijų algoritmas realizuotas kataloge:

src/lib/recommendation/

Modulio struktūra:

| Failas | Paskirtis |
| --- | --- |
| types.ts | Kandidatų, konfigūracijos ir rezultatų tipai |
| recommend.ts | Rekomendacijų algoritmo realizacija |
| recommend.test.ts | Automatiniai algoritmo testai |

Pagrindinės viešosios modulio funkcijos:

| Funkcija | Paskirtis |
| --- | --- |
| rankCandidates() | Įvertina ir surikiuoja tinkamus kandidatus |
| recommend() | Grąžina geriausią kandidatą ir jo įverčius |
| pickWinner() | Grąžina geriausią kandidatą be papildomų įverčių |

PickWinner funkcija išlaikyta siekiant suderinamumo
su anksčiau sukurtais sistemos komponentais.

Visi trys rekomendacijų vykdymo komponentai naudoja
tą patį centralizuotą algoritmą.

## 4. Algoritmo įvesties duomenys

Rekomendacijų algoritmui perduodamas kandidatų sąrašas.

Kiekvienas kandidatas aprašomas RecommendationCandidate
duomenų tipu.

| Laukas | Paskirtis |
| --- | --- |
| alert_id | Paieškos taisyklės identifikatorius |
| user_id | Naudotojo identifikatorius |
| match_mode | Rekomendavimo režimas |
| fuel_type | Degalų tipas |
| target_price | Maksimali naudotojo pasirinkta kaina |
| station_id | Degalinės identifikatorius |
| company | Degalinės įmonė arba prekės ženklas |
| address | Degalinės adresas |
| municipality | Savivaldybė |
| price | Degalų kaina |
| distance_km | Geografinis atstumas kilometrais |
| reported_at | Kainos duomenų pateikimo laikas |

Kainos reikšmė gali būti perduodama skaičiaus arba
tekstinės skaitinės reikšmės formatu.

Tai leidžia apdoroti PostgreSQL numeric tipo reikšmes,
kurios priklausomai nuo naudojamo duomenų bazės kliento
gali būti grąžinamos kaip tekstas.

Kainos pateikimo laikas yra privalomas kandidato laukas.

Algoritmas skirtas vienos paieškos taisyklės kandidatams
vertinti. Skirtingų naudotojų arba skirtingų paieškos
taisyklių kandidatai turi būti atskirti prieš perduodant
juos rekomendacijų moduliui.

## 5. Rekomendacijų generavimo etapai

Rekomendacijų generavimas susideda iš dviejų pagrindinių
etapų:

1. Tinkamų kandidatų atrankos duomenų bazėje.
2. Kandidatų validavimo, vertinimo ir rikiavimo
   rekomendacijų modulyje.

### 5.1. Kandidatų atranka duomenų bazėje

Duomenų bazėje atrenkamos tik naudotojo nustatytus
paieškos kriterijus atitinkančios degalinės.

Individualios paieškos taisyklės kandidatams gauti
naudojama get_alert_candidates_v2 RPC funkcija.

Periodinių užduočių komponentuose naudojamos tiesioginės
SQL užklausos su analogiškomis kandidatų atrankos sąlygomis.

Atrankos sąlygos:

- Paieškos taisyklė turi būti aktyvi.
- Degalų tipas turi sutapti su pasirinktu tipu.
- Degalų kaina negali viršyti tikslinės kainos.
- Degalų kaina turi būti didesnė už nulį.
- Degalinė turi patekti į pasirinktą paieškos spindulį.
- Prekės ženklas turi sutapti, jeigu jis pasirinktas.
- Kainos duomenys negali būti senesni nei septynios dienos.
- Kainos pateikimo laikas negali būti ateityje.

Individualioje RPC funkcijoje papildomai tikrinama
paieškos taisyklės nuosavybė.

### 5.2. Kandidatų validavimas

Rekomendacijų modulyje papildomai tikrinama:

- Ar kainos reikšmė yra baigtinis skaičius.
- Ar kainos reikšmė didesnė už nulį.
- Ar atstumas yra baigtinis skaičius.
- Ar atstumas nėra neigiamas.
- Ar kainos pateikimo laikas yra nurodytas.
- Ar kainos pateikimo laikas yra tinkamas.
- Ar kainos pateikimo laikas nėra ateityje.
- Ar kainos duomenų amžius neviršija nustatytos ribos.

Netinkami kandidatai pašalinami prieš atliekant
normalizavimą ir kriterijų vertinimą.

Degalų tipo, tikslinės kainos, prekės ženklo, paieškos
spindulio ir naudotojo nuosavybės kontrolė atliekama
kandidatų atrankos sluoksnyje.

Rekomendacijų modulis savarankiškai neatlieka visų
duomenų bazės atrankos sąlygų tikrinimo.

## 6. Rekomendavimo režimai

Sistema palaiko tris rekomendavimo režimus.

### 6.1. Cheapest

Cheapest režimo paskirtis yra parinkti mažiausią
degalų kainą turinčią tinkamą degalinę.

Pagrindinis kriterijus:

- Degalų kaina.

Jeigu kelių degalinių kainos vienodos, pirmenybė
suteikiama arčiau esančiai degalinei.

### 6.2. Closest

Closest režimo paskirtis yra parinkti arčiausiai
naudotojo pasirinktos vietos esančią tinkamą degalinę.

Pagrindinis kriterijus:

- Geografinis atstumas.

Jeigu kelių degalinių atstumai vienodi, pirmenybė
suteikiama mažesnę kainą turinčiai degalinei.

### 6.3. Best match

Best match režimo paskirtis yra parinkti tinkamiausią
degalinę, atsižvelgiant į kelis kriterijus.

Naudojami kriterijai:

- Degalų kaina.
- Geografinis atstumas.
- Kainos duomenų aktualumas.

Kiekvienam kriterijui suteikiamas atskiras svoris.

Visuose trijuose režimuose taikoma vienoda kandidatų
duomenų aktualumo validacija.

## 7. Matematinis rekomendacijų modelis

### 7.1. Žymėjimai

| Žymėjimas | Reikšmė |
| --- | --- |
| i | Vertinamo kandidato indeksas |
| p_i | Kandidato degalų kaina |
| d_i | Kandidato atstumas kilometrais |
| a_i | Kandidato kainos duomenų amžius dienomis |
| A_max | Maksimalus leidžiamas duomenų amžius |
| P_i | Normalizuotas kainos įvertis |
| D_i | Normalizuotas atstumo įvertis |
| F_i | Duomenų aktualumo įvertis |
| w_p | Kainos kriterijaus svoris |
| w_d | Atstumo kriterijaus svoris |
| w_f | Aktualumo kriterijaus svoris |
| S_i | Bendras kandidato įvertis |

Visi kriterijai vertinami minimizavimo principu.

Mažesnė įverčio reikšmė reiškia geresnį rezultatą.

### 7.2. Kriterijų normalizavimas

Degalų kaina matuojama eurais už litrą, o atstumas
matuojamas kilometrais.

Dėl skirtingų matavimo vienetų šių reikšmių negalima
tiesiogiai sudėti.

Kainos ir atstumo kriterijams naudojamas Min-Max
normalizavimo metodas.

Bendroji normalizavimo formulė:

$$
N(x_i)=\frac{x_i-x_{\min}}{x_{\max}-x_{\min}}
$$

Normalizuotos reikšmės patenka į intervalą nuo 0 iki 1.

Reikšmė 0 žymi geriausią kriterijaus reikšmę,
o reikšmė 1 – blogiausią.

Jeigu visų kandidatų kriterijaus reikšmės vienodos,
normalizuotas įvertis prilyginamas nuliui.

$$
N(x_i)=0,\quad x_{\max}=x_{\min}
$$

Taip išvengiama dalybos iš nulio.

### 7.3. Kainos kriterijus

Kainos kriterijus apskaičiuojamas pagal formulę:

$$
P_i=\frac{p_i-p_{\min}}{p_{\max}-p_{\min}}
$$

Čia:

- p_i – vertinamos degalinės kaina.
- p_min – mažiausia tinkamų kandidatų kaina.
- p_max – didžiausia tinkamų kandidatų kaina.

Pigiausia degalinė gauna kainos įvertį 0.

Brangiausia degalinė gauna kainos įvertį 1,
jeigu kandidatų kainos nėra vienodos.

### 7.4. Atstumo kriterijus

Atstumo kriterijus apskaičiuojamas pagal formulę:

$$
D_i=\frac{d_i-d_{\min}}{d_{\max}-d_{\min}}
$$

Čia:

- d_i – vertinamos degalinės atstumas.
- d_min – mažiausias kandidatų atstumas.
- d_max – didžiausias kandidatų atstumas.

Artimiausia degalinė gauna atstumo įvertį 0.

Tolimiausia degalinė gauna atstumo įvertį 1,
jeigu kandidatų atstumai nėra vienodi.

Atstumai apskaičiuojami naudojant PostGIS funkcijas.

Vertinamas geografinis atstumas, o ne realus
važiavimo keliais maršruto ilgis.

### 7.5. Duomenų aktualumo kriterijus

Kainos duomenų amžius apskaičiuojamas kaip skirtumas
tarp algoritmo vykdymo laiko ir kainos pateikimo laiko.

$$
a_i=\frac{t_{\mathrm{now}}-t_i}{86400000}
$$

Laiko reikšmės formulėje pateikiamos milisekundėmis.

Skaičius 86400000 atitinka vienos paros milisekundžių
skaičių.

Numatytasis maksimalus kainos duomenų amžius:

$$
A_{\max}=7
$$

Kandidato duomenų aktualumo įvertis:

$$
F_i=\frac{a_i}{A_{\max}}
$$

Naujausi duomenys gauna įvertį, artimą nuliui.

Septynių dienų senumo duomenys gauna įvertį 1.

Kandidatas laikomas tinkamu, jeigu:

$$
0\leq a_i\leq A_{\max}
$$

Kandidatai, kurių duomenys senesni nei nustatyta riba
arba kurių pateikimo laikas yra ateityje, atmetami.

Aktualumo kriterijus normalizuojamas pagal nustatytą
maksimalų amžių, o ne pagal kitų kandidatų duomenų amžių.

Taip aktualumo įvertis išlieka palyginamas
nepriklausomai nuo kitų kandidatų aktualumo.

### 7.6. Kriterijų svoriai

Numatytieji best_match režimo kriterijų svoriai:

| Kriterijus | Svoris | Procentinė dalis |
| --- | ---: | ---: |
| Degalų kaina | 0.6 | 60 % |
| Geografinis atstumas | 0.3 | 30 % |
| Duomenų aktualumas | 0.1 | 10 % |

Svorių suma:

$$
w_p+w_d+w_f=1
$$

Kainai suteikiamas didžiausias svoris, nes pagrindinė
pilKura sistemos paskirtis yra padėti naudotojui
rasti ekonomiškai patrauklią degalinę.

Atstumo kriterijui suteikiamas antras pagal dydį
svoris, nes ilgesnė kelionė gali sumažinti mažesnės
degalų kainos teikiamą naudą.

Aktualumo kriterijui suteikiamas mažesnis svoris,
nes labai seni kainų duomenys jau pašalinami
kandidatų validavimo etape.

Svoriai parinkti projektavimo metu, atsižvelgiant
į sistemos paskirtį.

Jų optimalumas nėra pagrįstas empiriniu naudotojų
preferencijų tyrimu.

### 7.7. Bendras kandidato įvertis

Best match režime naudojamas svertinės sumos metodas
(Weighted Sum Model, WSM).

Bendroji formulė:

$$
S_i=w_pP_i+w_dD_i+w_fF_i
$$

Pritaikius numatytuosius kriterijų svorius:

$$
S_i=0.6P_i+0.3D_i+0.1F_i
$$

Bendras kandidato įvertis patenka į intervalą
nuo 0 iki 1.

Geriausiu kandidatu laikomas mažiausią bendrą
įvertį turintis kandidatas.

$$
i^*=\operatorname{argmin}_i S_i
$$

Cheapest režime bendras įvertis apskaičiuojamas:

$$
S_i=P_i
$$

Closest režime bendras įvertis apskaičiuojamas:

$$
S_i=D_i
$$

## 8. Praktinis algoritmo veikimo pavyzdys

Tarkime, kad naudotojo paieškos kriterijus atitinka
trys degalinės.

Pavyzdyje naudojami sintetiniai duomenys.

### 8.1. Pradiniai duomenys

| Degalinė | Kaina, EUR/l | Atstumas, km | Duomenų amžius, d. |
| --- | ---: | ---: | ---: |
| A | 1.500 | 10 | 3 |
| B | 1.550 | 3 | 1 |
| C | 1.800 | 1 | 2 |

Visi kandidatai atitinka duomenų aktualumo ribą.

Mažiausia kaina yra 1.500 EUR/l.

Didžiausia kaina yra 1.800 EUR/l.

Mažiausias atstumas yra 1 km.

Didžiausias atstumas yra 10 km.

### 8.2. Degalinės A įvertis

Kainos kriterijus:

$$
P_A=\frac{1.500-1.500}{1.800-1.500}=0
$$

Atstumo kriterijus:

$$
D_A=\frac{10-1}{10-1}=1
$$

Aktualumo kriterijus:

$$
F_A=\frac{3}{7}\approx0.4286
$$

Bendras įvertis:

$$
S_A=0.6(0)+0.3(1)+0.1(0.4286)
$$

$$
S_A\approx0.3429
$$

### 8.3. Degalinės B įvertis

Kainos kriterijus:

$$
P_B=\frac{1.550-1.500}{1.800-1.500}
\approx0.1667
$$

Atstumo kriterijus:

$$
D_B=\frac{3-1}{10-1}\approx0.2222
$$

Aktualumo kriterijus:

$$
F_B=\frac{1}{7}\approx0.1429
$$

Bendras įvertis:

$$
S_B=0.6(0.1667)+0.3(0.2222)+0.1(0.1429)
$$

$$
S_B\approx0.1810
$$

### 8.4. Degalinės C įvertis

Kainos kriterijus:

$$
P_C=\frac{1.800-1.500}{1.800-1.500}=1
$$

Atstumo kriterijus:

$$
D_C=\frac{1-1}{10-1}=0
$$

Aktualumo kriterijus:

$$
F_C=\frac{2}{7}\approx0.2857
$$

Bendras įvertis:

$$
S_C=0.6(1)+0.3(0)+0.1(0.2857)
$$

$$
S_C\approx0.6286
$$

### 8.5. Galutiniai rezultatai

| Vieta | Degalinė | Kaina | Atstumas | Aktualumas | Bendras įvertis |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | B | 0.1667 | 0.2222 | 0.1429 | 0.1810 |
| 2 | A | 0.0000 | 1.0000 | 0.4286 | 0.3429 |
| 3 | C | 1.0000 | 0.0000 | 0.2857 | 0.6286 |

Best match režime rekomenduojama degalinė B.

Nors degalinė B nėra nei pigiausia, nei artimiausia,
ji gauna geriausią bendrą kriterijų įvertį.

Skirtingų rekomendavimo režimų rezultatai:

| Režimas | Rekomenduojama degalinė |
| --- | --- |
| cheapest | A |
| closest | C |
| best_match | B |

Pavyzdys parodo, kad daugiakriteris algoritmas leidžia
parinkti kompromisinį variantą, kurio nebūtų galima
gauti vertinant tik vieną kriterijų.

## 9. Kainų duomenų aktualumo pavyzdys

Tarkime, kad duomenų bazėje randamos šios degalinės:

| Degalinė | Kaina, EUR/l | Atstumas, km | Duomenų amžius |
| --- | ---: | ---: | --- |
| A | 1.400 | 2 | 10 dienų |
| B | 1.550 | 3 | 1 diena |
| C | 1.600 | 4 | 2 dienos |

Nors degalinė A turi mažiausią kainą, jos duomenys
senesni nei septynios dienos.

Todėl degalinė A pašalinama kandidatų validavimo etape.

Toliau vertinamos tik degalinės B ir C.

Min-Max normalizavimo ribos apskaičiuojamos naudojant
tik tinkamus kandidatus.

Šis mechanizmas neleidžia pasenusioms kainoms
iškraipyti galutinių rekomendacijų rezultatų.

Jeigu visi kandidatai netinkami, algoritmas
nepateikia rekomendacijos.

## 10. Konfigūruojami algoritmo parametrai

Rekomendacijų algoritmas palaiko papildomą
RecommendationOptions konfigūraciją.

Galimi parametrai:

| Parametras | Paskirtis |
| --- | --- |
| weights | Kriterijų svorių pakeitimas |
| maxAgeDays | Maksimalaus duomenų amžiaus pakeitimas |
| now | Atskaitos laiko nustatymas |

Numatytieji parametrai:

- price: 0.6
- distance: 0.3
- freshness: 0.1
- maxAgeDays: 7

Pasirinktiniai svoriai sujungiami su numatytaisiais
svoriais ir normalizuojami pagal jų sumą.

$$
w'_j=\frac{w_j}{\sum_k w_k}
$$

Svoriai negali būti neigiami arba nebaigtiniai.

Bendra svorių suma turi būti teigiama ir baigtinė.

Maksimalus duomenų amžius turi būti teigiamas
baigtinis skaičius.

Atskaitos laikas turi būti tinkama datos reikšmė.

Now parametras leidžia automatiniuose testuose
naudoti fiksuotą laiką.

Tai užtikrina, kad duomenų aktualumo testų rezultatai
nepriklausytų nuo realaus testų vykdymo laiko.

Konfigūruojami parametrai realizuoti algoritmo
programinėje sąsajoje.

Galutiniam naudotojui nėra realizuota atskira
kriterijų svorių keitimo sąsaja.

Duomenų bazės kandidatų atrankos užklausose
naudojama fiksuota septynių dienų aktualumo riba.

Norint pakeisti šią ribą visos sistemos mastu,
reikėtų suderinti SQL atrankos ir TypeScript
algoritmo konfigūraciją.

## 11. Vienodų įverčių sprendimas

Kai keli kandidatai gauna vienodą bendrą įvertį,
taikomos papildomos rikiavimo taisyklės.

Cheapest režime prioritetai:

1. Mažesnis kainos įvertis.
2. Mažesnis atstumas.
3. Naujesni kainos duomenys.
4. Degalinės identifikatorius.

Closest režime prioritetai:

1. Mažesnis atstumo įvertis.
2. Mažesnė kaina.
3. Naujesni kainos duomenys.
4. Degalinės identifikatorius.

Best match režime prioritetai:

1. Mažesnis bendras įvertis.
2. Mažesnė kaina.
3. Mažesnis atstumas.
4. Naujesni kainos duomenys.
5. Degalinės identifikatorius.

Galutinis palyginimas pagal degalinės identifikatorių
užtikrina deterministinį skirtingų degalinių rikiavimą,
kai jų vertinimo kriterijai yra vienodi.

Algoritmas naudoja tiesioginį skaitinių įverčių
palyginimą, netaikant atskiros paklaidos ribos
beveik vienodiems slankiojo kablelio įverčiams.

## 12. Algoritmo veikimo diagrama

```mermaid
flowchart TD
    START([Pradžia]) --> SQL[SQL kandidatų atranka]
    SQL --> INPUT[Kandidatų sąrašas]
    INPUT --> CONFIG[Konfigūracijos validavimas]
    CONFIG --> VALIDATE[Kandidatų validavimas]
    VALIDATE --> EMPTY{Yra tinkamų kandidatų?}

    EMPTY -->|Ne| NULL[Grąžinamas null arba tuščias sąrašas]
    EMPTY -->|Taip| NORMALIZE[Kainos ir atstumo normalizavimas]

    NORMALIZE --> FRESHNESS[Aktualumo įverčio skaičiavimas]
    FRESHNESS --> MODE{Rekomendavimo režimas}

    MODE -->|cheapest| PRICE[Kainos įvertis]
    MODE -->|closest| DISTANCE[Atstumo įvertis]
    MODE -->|best_match| WEIGHTED[Svertinis bendras įvertis]

    PRICE --> SORT[Kandidatų rikiavimas]
    DISTANCE --> SORT
    WEIGHTED --> SORT

    SORT --> TIE[Papildomos vienodų įverčių taisyklės]
    TIE --> RESULT[Surikiuoti kandidatai arba geriausias kandidatas]

    RESULT --> END([Pabaiga])
    NULL --> END
```

## 13. Algoritmo pseudokodas

```text
FUNCTION rankCandidates(candidates, mode, options):

    now = options.now OR currentTime
    maxAge = options.maxAgeDays OR 7
    weights = resolveWeights(options.weights)

    VALIDATE configuration

    validCandidates = EMPTY LIST

    FOR EACH candidate IN candidates:

        IF candidate.price is invalid:
            CONTINUE

        IF candidate.distance is invalid:
            CONTINUE

        IF candidate.reported_at is invalid:
            CONTINUE

        age = calculateAge(candidate.reported_at, now)

        IF age < 0 OR age > maxAge:
            CONTINUE

        ADD candidate TO validCandidates

    IF validCandidates is empty:
        RETURN empty list

    IF mode is not specified:
        mode = first valid candidate's match mode

    minPrice = minimum price of validCandidates
    maxPrice = maximum price of validCandidates

    minDistance = minimum distance of validCandidates
    maxDistance = maximum distance of validCandidates

    results = EMPTY LIST

    FOR EACH candidate IN validCandidates:

        priceScore = normalize(
            candidate.price,
            minPrice,
            maxPrice
        )

        distanceScore = normalize(
            candidate.distance,
            minDistance,
            maxDistance
        )

        freshnessScore = candidate.age / maxAge

        IF mode == cheapest:
            totalScore = priceScore

        ELSE IF mode == closest:
            totalScore = distanceScore

        ELSE:
            totalScore =
                weights.price * priceScore
                + weights.distance * distanceScore
                + weights.freshness * freshnessScore

        ADD candidate and scores TO results

    SORT results BY totalScore
        AND additional tie-breaking criteria

    RETURN results

FUNCTION recommend(candidates, mode, options):

    ranked = rankCandidates(candidates, mode, options)

    IF ranked is empty:
        RETURN null

    RETURN first element of ranked
```

Pseudokodas supaprastintai vaizduoja realizuotą
algoritmo veikimo principą.

## 14. Rekomendacijų paaiškinamumas

Rekomendacijų modulis gali grąžinti ne tik pasirinktą
degalinę, bet ir jos vertinimo informaciją.

RecommendationResult struktūrą sudaro:

- candidate – pasirinktas kandidatas.
- mode – naudotas rekomendavimo režimas.
- score – kriterijų ir bendro įverčio reikšmės.

Score struktūrą sudaro:

- price – normalizuotas kainos įvertis.
- distance – normalizuotas atstumo įvertis.
- freshness – aktualumo įvertis.
- total – bendras įvertis.

Pavyzdinis rezultatas:

```json
{
  "candidate": {
    "alert_id": "alert-1",
    "user_id": "user-1",
    "match_mode": "best_match",
    "fuel_type": "petrol95",
    "target_price": 1.9,
    "station_id": "station-b",
    "company": "Degalinė B",
    "address": "Pavyzdinis adresas",
    "price": 1.55,
    "distance_km": 3,
    "reported_at": "2026-11-27T12:00:00Z"
  },
  "mode": "best_match",
  "score": {
    "price": 0.1667,
    "distance": 0.2222,
    "freshness": 0.1429,
    "total": 0.1810
  }
}
```

Pateiktos reikšmės yra suapvalintos ir atitinka
ankstesnį sintetinį skaičiavimo pavyzdį.

Pavyzdžio atskaitos laikas yra 2026-11-28 12:00 UTC.

Tokia rezultatų struktūra leidžia nustatyti,
kaip atskiri kriterijai prisidėjo prie galutinio
rekomendacijos įverčio.

Rekomendacijų paaiškinamumas realizuotas algoritmo
programinės sąsajos lygmeniu.

Atskira vizualinė kriterijų įverčių pateikimo
naudotojui sąsaja kursinio darbo metu nesukurta.

## 15. Algoritmo sudėtingumas

Tarkime, kad algoritmui perduodama n kandidatų.

Kandidatų validavimas atliekamas per vieną
kandidatų sąrašo perėjimą.

Laiko sudėtingumas:

O(n)

Minimalių ir maksimalių kriterijų reikšmių
nustatymas taip pat reikalauja tiesinio
kandidatų sąrašo perėjimo.

Laiko sudėtingumas:

O(n)

Kriterijų įverčių apskaičiavimas:

O(n)

Kandidatų rikiavimas įprastu atveju:

O(n log n)

Bendras teorinis algoritmo laiko sudėtingumas,
atsižvelgiant į rikiavimo operaciją:

O(n log n)

Papildomos atminties sudėtingumas:

O(n)

Šie įverčiai taikomi TypeScript rekomendacijų
moduliui, neįtraukiant SQL užklausų, geografinės
atrankos ir išorinių paslaugų vykdymo laiko.

Konkreti JavaScript rikiavimo realizacija priklauso
nuo naudojamos vykdymo aplinkos.

Našumo ir didelės apkrovos matavimai kursinio
darbo metu nebuvo atlikti.

## 16. Algoritmo testavimas

Rekomendacijų algoritmui sukurti 35 automatiniai
vienetiniai testai.

Testuojamos šios funkcionalumo grupės:

- Tuščio kandidatų sąrašo apdorojimas.
- Vieno kandidato apdorojimas.
- Cheapest režimas.
- Closest režimas.
- Best match režimas.
- Vienodų kriterijų reikšmių apdorojimas.
- Skaitinių kainų konvertavimas.
- Netinkamų kainų atmetimas.
- Netinkamų atstumų atmetimas.
- Pasenusių kainų atmetimas.
- Ateities datų atmetimas.
- Trūkstamų kainos datų atmetimas.
- Aktualumo ribinės reikšmės.
- Pasirinktiniai kriterijų svoriai.
- Netinkamos konfigūracijos atmetimas.
- Deterministinis kandidatų rikiavimas.
- Rekomendacijų įverčių pateikimas.
- Pradinių duomenų nemodifikavimas.

Testai vykdomi naudojant Node.js integruotą
node:test testavimo mechanizmą.

Komanda:

```bash
npm test
```

2026-11-28 visi 35 rekomendacijų algoritmo testai
buvo atlikti sėkmingai.

Išsamesnė testavimo metodika aprašyta TESTING.md faile.

## 17. Pradinės ir patobulintos realizacijų palyginimas

| Savybė | Pradinė realizacija | Patobulinta realizacija |
| --- | --- | --- |
| Rekomendavimo režimai | 3 | 3 |
| Best match kriterijai | 2 | 3 |
| Kainos svoris | 50 % | 60 % |
| Atstumo svoris | 50 % | 30 % |
| Aktualumo svoris | Nenaudojamas | 10 % |
| Min-Max normalizavimas | Yra | Yra |
| Algoritmo realizacijos | 3 dubliuojamos | 1 centralizuota |
| Aktualumo validacija | Nėra | Yra |
| Konfigūruojami svoriai | Nėra | Yra |
| Atskirų kriterijų įverčiai | Negrąžinami | Grąžinami |
| Deterministinis galutinis rikiavimas | Ribotas | Pagal papildomus kriterijus |
| Algoritmo vienetiniai testai | Nebuvo | 35 |

Patobulinta realizacija išlaiko ankstesnius
rekomendavimo režimus, tačiau papildo juos
aktualumo vertinimu, konfigūravimo galimybėmis,
centralizuota validacija ir automatiniu testavimu.

## 18. Algoritmo apribojimai

- Kriterijų svoriai parinkti projektavimo metu ir
  nėra pagrįsti naudotojų preferencijų tyrimu.
- Min-Max normalizavimo rezultatai priklauso nuo
  konkretaus kandidatų sąrašo.
- Pridėjus arba pašalinus kandidatą gali pasikeisti
  kitų kandidatų normalizuoti įverčiai ir eiliškumas.
- Kraštutinės kainų arba atstumų reikšmės gali
  paveikti kitų kandidatų įverčių pasiskirstymą.
- Algoritmas vertina geografinį, o ne faktinį
  važiavimo keliais atstumą.
- Nevertinamos transporto priemonės degalų sąnaudos.
- Nevertinamas planuojamas įsigyti degalų kiekis.
- Neapskaičiuojamos realios kelionės išlaidos.
- Nevertinamas degalinės darbo laikas.
- Duomenų aktualumas vertinamas pagal pateikimo laiką,
  tačiau tai negarantuoja faktinio kainos tikslumo.
- Septynių dienų aktualumo riba yra projektavimo
  sprendimas, o ne empiriškai nustatyta optimali riba.
- Kriterijų įverčiai nėra tiesiogiai pateikiami
  galutiniam naudotojui.
- Algoritmas nėra mašininio mokymosi modelis ir
  automatiškai nesimoko iš naudotojų elgsenos.
- Algoritmo našumas esant didelei apkrovai
  nebuvo empiriškai įvertintas.

## 19. Galimos tolesnio tobulinimo kryptys

- Individualių kriterijų svorių pasirinkimas.
- Naudotojų preferencijų tyrimas.
- Kriterijų svorių jautrumo analizė.
- Faktinio važiavimo maršruto atstumo įtraukimas.
- Kelionės degalų sąnaudų apskaičiavimas.
- Bendros finansinės naudos vertinimas.
- Degalinių darbo laiko integravimas.
- Rekomendacijų paaiškinimų pateikimas naudotojo sąsajoje.
- Alternatyvių daugiakriterio vertinimo metodų palyginimas.
- Algoritmo našumo ir apkrovos testavimas.

## 20. Išvados

Kursinio darbo metu pilKura rekomendacijų algoritmas
centralizuotas ir papildytas daugiakriteriu svertinio
vertinimo modeliu.

Į algoritmą įtrauktas kainų duomenų aktualumo kriterijus,
papildomi kandidatų validavimo mechanizmai, konfigūruojami
kriterijų svoriai ir atskirų kriterijų įverčių pateikimas.

Centralizuota realizacija leidžia naudoti vienodą
rekomendacijų logiką skirtinguose sistemos komponentuose.

Automatinių testų rezultatai patvirtina algoritmo
veikimo atitiktį testuotiems funkciniams scenarijams.

Patobulintas algoritmas sudaro pagrindą tolesniam
personalizuotų degalinių rekomendacijų sistemos vystymui.

## 21. Susijusi dokumentacija

- [Projekto aprašymas](../README.md)
- [Sistemos architektūra](ARCHITECTURE.md)
- [Sistemos testavimas](TESTING.md)
## 22. Praktinis testavimas su realiais degalinių duomenimis

2026-11-28 rekomendacijų algoritmas išbandytas lokalioje
aplikacijoje naudojant Supabase duomenų bazėje esančius
2026-11-27 degalų kainų duomenis.

### 22.1. Best match režimo rezultatas

Naudotojo pasirinkti kriterijai:

- Kuro tipas: Benzinas 95.
- Maksimali kaina: 1.800 EUR/l.
- Maksimalus atstumas: 30 km.
- Degalinių tinklas: visi tinklai.
- Režimas: Best match.

Sistema pateikė šią rekomendaciją:

| Parametras | Reikšmė |
|---|---|
| Degalinė | Jozita |
| Adresas | Ukmergės g. 130, Vilnius |
| Kaina | 1.570 EUR/l |
| Atstumas | 3.1 km |
| Kainos kriterijaus įvertis | 0.0000 |
| Atstumo kriterijaus įvertis | 0.0879 |
| Aktualumo kriterijaus įvertis | 0.2257 |
| Bendras įvertis | 0.0489 |

Bendro įverčio patikrinimas naudojant sąsajoje
atvaizduotus suapvalintus kriterijų įverčius:

S = 0.60 * 0.0000 + 0.30 * 0.0879 + 0.10 * 0.2257

S = 0.04894

Suapvalintas rezultatas: 0.0489.

Rankiniu būdu apskaičiuotas rezultatas sutampa su
naudotojo sąsajoje pateiktu bendru rekomendacijos įverčiu.

### 22.2. Rekomendavimo režimų palyginimas

Naudojant tą pačią vietą, kuro tipą, maksimalią kainą
ir paieškos atstumą, išbandyti du rekomendavimo režimai.

| Kriterijus | Best match | Closest |
|---|---|---|
| Degalinė | Jozita | Neste Lietuva |
| Kaina | 1.570 EUR/l | 1.649 EUR/l |
| Atstumas | 3.1 km | 0.7 km |

Best match režimas pateikė pigesnę degalinę,
o Closest režimas – arčiau naudotojo esančią degalinę.

Kainos skirtumas sudarė 0.079 EUR/l.
Perkant 50 litrų kuro, kainos skirtumas būtų 3.95 EUR,
neįskaičiuojant papildomų kelionės sąnaudų.

### 22.3. Tuščio rezultato scenarijus

Nustačius maksimalią benzino kainą 0.500 EUR/l,
sistema nepateikė degalinės rekomendacijos.

Naudotojo sąsajoje parodytas pranešimas
"Tinkamų degalinių nerasta".

Taip praktiškai patikrintas scenarijus, kai nė vienas
kandidatas neatitinka naudotojo nustatytų kriterijų.

Pateikti rezultatai yra konkretaus testavimo momento
duomenys. Pasikeitus kainoms, vietai arba duomenų aktualumui,
rekomendacijos gali pasikeisti.

---

## III etapas – individualūs rekomendavimo kriterijų svoriai

### Individuali konfigūracija

II etape Best match režimas naudojo numatytuosius
kriterijų svorius:

- Kaina: 60 %.
- Atstumas: 30 %.
- Aktualumas: 10 %.

III etape naudotojams suteikta galimybė individualiai
keisti šiuos svorius.

Numatytieji svoriai taikomi naudotojams,
kurie dar neturi išsaugotos konfigūracijos.

### Duomenų saugojimas

Individualūs nustatymai saugomi PostgreSQL
user_preferences lentelėje.

| Laukas | Paskirtis |
| --- | --- |
| user_id | Naudotojo identifikatorius |
| price_weight | Kainos svoris |
| distance_weight | Atstumo svoris |
| freshness_weight | Aktualumo svoris |
| updated_at | Paskutinio atnaujinimo laikas |

Kiekvienas naudotojas gali turėti vieną individualių
nustatymų įrašą.

Duomenų izoliacija užtikrinama naudojant
Row-Level Security politikas.

### Svorių validacija

Realizacijos failas:

src/lib/preferences/weights.ts

Validacijos taisyklės:

- Svoriai turi būti sveikieji skaičiai.
- Kiekvienas svoris turi būti nuo 0 iki 100.
- Visų trijų svorių suma turi būti lygi 100.

Funkcija validateWeights tikrina pateiktas reikšmes.

Funkcija toRecommendationWeights konvertuoja
procentines reikšmes į algoritmui tinkamus svorius.

Pavyzdys:

```typescript
{
  price: 70,
  distance: 20,
  freshness: 10
}
```

Konvertavimo rezultatas:

```typescript
{
  price: 0.7,
  distance: 0.2,
  freshness: 0.1
}
```

### Individualių svorių poveikis

Pateikiamas teorinis pavyzdys su dviem kandidatais,
turinčiais vienodo aktualumo kainų duomenis.

| Degalinė | Kaina | Atstumas |
| --- | ---: | ---: |
| A | 1.50 EUR/l | 10 km |
| B | 1.55 EUR/l | 1 km |

Normalizuoti kainos ir atstumo įverčiai:

| Degalinė | Kainos įvertis | Atstumo įvertis |
| --- | ---: | ---: |
| A | 0 | 1 |
| B | 1 | 0 |

Naudotojas A nustato kainos prioritetą:

- Kaina: 100 %.
- Atstumas: 0 %.
- Aktualumas: 0 %.

Rezultatas:

- Degalinės A įvertis: 0.
- Degalinės B įvertis: 1.
- Rekomenduojama degalinė A.

Naudotojas B nustato atstumo prioritetą:

- Kaina: 0 %.
- Atstumas: 100 %.
- Aktualumas: 0 %.

Rezultatas:

- Degalinės A įvertis: 1.
- Degalinės B įvertis: 0.
- Rekomenduojama degalinė B.

Mažesnis bendras įvertis reiškia tinkamesnį kandidatą.

Šis pavyzdys iliustruoja, kaip identiški kandidatai
gali būti skirtingai įvertinti priklausomai nuo
individualios naudotojo konfigūracijos.

Tai skaičiavimo pavyzdys, o ne realių degalinių
kainų matavimo rezultatas.

### Integracija į sistemą

Individualūs kriterijų svoriai perduodami
esamam rekomendacijų algoritmui.

| Failas | Paskirtis |
| --- | --- |
| src/lib/preferences/weights.ts | Svorių validacija ir konvertavimas |
| src/lib/preferences/server.ts | Nustatymų gavimas ir išsaugojimas |
| src/app/alerts/PreferencesForm.tsx | Nustatymų keitimo sąsaja |
| src/app/alerts/preferences-actions.ts | Nustatymų išsaugojimo Server Action |
| src/app/alerts/page.tsx | Individualizuotos rekomendacijos gavimas |
| src/app/alerts/actions.ts | Rekomendacija kuriant taisyklę |
| src/app/api/preferences/route.ts | Individualių nustatymų REST API |
| src/app/api/notify-alerts/route.ts | Periodinės individualizuotos rekomendacijos |
| notify/notify-alerts.js | Atskiras periodinių pranešimų skriptas |

Rekomendacijų algoritmas išlieka centralizuotas:

src/lib/recommendation/recommend.ts

Nekuriamas atskiras algoritmas kiekvienam naudotojui.
Keičiami tik algoritmui perduodami parametrai.

### Rekomendavimo režimų nepriklausomumas

Individualūs kriterijų svoriai naudojami
Best match režime.

Cheapest režime pagrindiniu kriterijumi išlieka kaina.

Closest režime pagrindiniu kriterijumi išlieka atstumas.

Visuose režimuose išlaikomas netinkamų ir pasenusių
kandidatų filtravimas.

### Testavimas

Individualių svorių testavimo failas:

src/lib/preferences/weights.test.ts

Rekomendacijų algoritmo testavimo failas:

src/lib/recommendation/recommend.test.ts

2026-12-03 testavimo rezultatai:

- Rekomendacijų algoritmo testai: 35/35.
- Individualių svorių testai: 13/13.
- Visi projekto automatiniai testai: 68/68.

Individualių svorių perdavimas integruotas ir į
periodinių Telegram pranešimų logiką, tačiau
atskiras praktinis šios integracijos bandymas
dar neatliktas.

### Išvada

III etape rekomendacijų algoritmas papildytas
individualia naudotojų konfigūracija nekeičiant
pagrindinės kandidatų vertinimo architektūros.

Toks sprendimas leidžia išlaikyti bendrą
rekomendavimo logiką ir kartu pritaikyti
rekomendacijas skirtingiems naudotojų poreikiams.