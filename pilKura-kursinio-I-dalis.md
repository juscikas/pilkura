# pilKura

## Kursinio darbo I dalis: projektavimo dokumentas

## 1. Problema ir idėja

**Sistema vienu sakiniu:**  
„pilKura“ – vairuotojams skirta mobili sistema, padedanti palyginti skirtingų degalinių kuro kainas ir pasirinkti tinkamiausią degalinę pagal kainą bei atstumą.

**Problema ir dabartinis procesas:**  
Vairuotojas, norėdamas pasirinkti degalinę, dažnai turi atskirai ieškoti informacijos apie kuro kainas, degalinės vietą ir atstumą. Esamose programėlėse ši informacija gali būti pateikiama ne vienoje vietoje arba pagrindinis dėmesys skiriamas kitoms funkcijoms, pavyzdžiui, navigacijai ar kuro pylimų statistikai. Dėl to nėra patogu greitai palyginti kelis variantus ir priimti sprendimą pagal savo prioritetus.

**Nauda:**  
Sistema vienoje vietoje pateiks degalinių kainas ir atstumą iki jų. Naudotojas galės greičiau palyginti galimus variantus ir pasirinkti degalinę, kuri geriausiai atitinka jo pasirinkimo kriterijus.

**Naudotojai:**  
Pagrindiniai sistemos naudotojai yra vairuotojai, kurie prieš pildami degalus nori rasti ekonomiškai tinkamą degalinę. Naudotojas galės pasirinkti kuro rūšį, peržiūrėti netoliese esančias degalines, palyginti jų kainas ir pasirinkti tinkamiausią variantą.

**Prielaidos:**
- Daroma prielaida, kad sistema gauna degalinių kainų, vietos ir atstumo duomenis.
- Daroma prielaida, kad naudotojas turi interneto ryšį ir leidžia sistemai naudoti jo buvimo vietą arba ją nurodo pats.
- Daroma prielaida, kad degalinių kainos gali pasikeisti, todėl prie kainos turi būti nurodomas jos atnaujinimo laikas.
- Šiame etape pagrindinis dėmesys skiriamas degalinės pasirinkimo logikai, o ne visoms galutinės programėlės funkcijoms.

## 2. Apimtis

| Funkcija | Ką naudotojas galės atlikti | Pagrindinis modulis ar pagalbinė funkcija |
|---|---|---|
| Degalinių paieška | Peržiūrėti netoliese esančias degalines pagal pasirinktą kuro rūšį | Pagalbinė funkcija |
| Kainų palyginimas | Palyginti skirtingų degalinių kuro kainas ir atstumus | **Pagrindinis modulis** |
| Degalinės pasirinkimas | Gauti sistemos parinktą tinkamiausią degalinę pagal nustatytus kriterijus | **Pagrindinis modulis** |
| Kuro pylimo registravimas | Išsaugoti kuro pylimo datą, kiekį, kainą ir ridą | Pagalbinė funkcija |
| Išlaidų ir sąnaudų peržiūra | Peržiūrėti kuro išlaidas ir apskaičiuotas automobilio sąnaudas | Pagalbinė funkcija |

**Į kursinio darbo apimtį neįeina:**  
Šiame etape neplanuojama įgyvendinti atsiskaitymo už degalus, lojalumo programų integracijų, visų degalinių tinklų administravimo, sudėtingo automobilio priežiūros valdymo ar kitų funkcijų, kurios nėra būtinos pagrindiniam degalinės pasirinkimo scenarijui. Taip pat šiame etape neįgyvendinamas pilnas gamybinis kainų duomenų surinkimo sprendimas – bus naudojami prototipui tinkami duomenys.

## 3. Pagrindinis modulis

**Pavadinimas ir atsakomybė:**  
**Degalinės pasirinkimo modulis.**

Modulis atsakingas už tinkamiausios degalinės parinkimą pagal naudotojo pasirinktą kuro rūšį, degalinių kuro kainas ir atstumą nuo naudotojo vietos.

**Logika, kurią reikės projektuoti ir testuoti:**  
Modulis turi palyginti kelias tinkamas degalines, įvertinti jų kainą ir atstumą bei atmesti variantus, kurie neatitinka naudotojo pasirinktos kuro rūšies. Galutiniame rezultate naudotojui turi būti pateikiamas tinkamiausias variantas ir informacija, leidžianti suprasti pasirinkimą.

**Įvestis:**  
- naudotojo vieta;
- pasirinkta kuro rūšis;
- galimų degalinių sąrašas;
- kiekvienos degalinės kuro kaina;
- kiekvienos degalinės atstumas nuo naudotojo;
- pasirinkimo kriterijai.

Pavyzdys:

```text
Kuro rūšis: benzinas 95
Naudotojo vieta: Vilnius, Konstitucijos pr.
Degalinė A: 1,55 €/l, 1,2 km
Degalinė B: 1,52 €/l, 4,8 km
Degalinė C: 1,58 €/l, 0,7 km
```

**Išvestis:**  
Sistema pateikia tinkamiausią degalinę, jos kainą ir atstumą.

Pavyzdys:

```text
Rekomenduojama:
Degalinė B
Kaina: 1,52 €/l
Atstumas: 4,8 km
```

**Veikimo eiga:**
1. Sistema gauna naudotojo vietą ir pasirinktą kuro rūšį.
2. Iš galimų degalinių atrenkamos tos, kurios turi pasirinktos kuro rūšies kainą.
3. Patikrinama, ar degalinių duomenys yra tinkami naudoti, įskaitant kainos atnaujinimo informaciją.
4. Apskaičiuojamas kiekvienos tinkamos degalinės pasirinkimo rezultatas pagal kainą ir atstumą.
5. Variantai surikiuojami pagal gautą rezultatą.
6. Naudotojui pateikiama tinkamiausia degalinė ir pagrindiniai jos duomenys.

### Taisyklės arba sprendimo žingsniai

1. **Kuro rūšies taisyklė.** Į vertinimą įtraukiamos tik tos degalinės, kuriose yra naudotojo pasirinktos kuro rūšies kaina.
2. **Duomenų tinkamumo taisyklė.** Degalinė negali būti rekomenduojama, jeigu nėra būtinos kainos arba jos kainos duomenys laikomi netinkamais naudoti pagal sistemoje nustatytą atnaujinimo ribą.
3. **Pasirinkimo taisyklė.** Tinkamos degalinės įvertinamos pagal kainos ir atstumo kriterijus, o sistema parenka geriausią bendrą rezultatą pagal nustatytą kriterijų svorį.
4. **Lygybės taisyklė.** Jeigu keli variantai gauna vienodą rezultatą, pirmenybė teikiama arčiau esančiai degalinei.

### Scenarijai būsimiems testams

| Scenarijus | Pradinės sąlygos ir konkreti įvestis | Veiksmas | Tikslus laukiamas rezultatas |
|---|---|---|---|
| Įprastas atvejis | Benzinas 95. A: 1,55 €/l ir 1,2 km; B: 1,52 €/l ir 4,8 km; C: 1,58 €/l ir 0,7 km. | Vykdomas degalinių palyginimas. | Sistema pateikia vieną tinkamiausią variantą pagal nustatytą kainos ir atstumo vertinimo taisyklę bei parodo jo kainą ir atstumą. |
| Ribinis atvejis arba konfliktas | A: 1,50 €/l ir 10 km; B: 1,54 €/l ir 1 km. | Vykdomas palyginimas, kai pigiausia degalinė yra gerokai toliau. | Sistema neparenka vien tik pagal mažiausią kainą, o pritaiko nustatytą kainos ir atstumo vertinimo taisyklę. |
| Klaida arba neįmanomas rezultatas | Pasirinkta benzino 95 rūšis, tačiau nė viena pateikta degalinė neturi galiojančios benzino 95 kainos. | Vykdomas paieškos ir pasirinkimo modulis. | Sistema nepateikia išgalvotos rekomendacijos ir aiškiai informuoja, kad tinkamos degalinės rasti nepavyko. |

**Jei modulis naudoja AI:**  
Netaikoma. Pagrindinis modulis numatomas kaip taisyklėmis ir skaičiavimais paremtas sprendimas, kurio rezultatus galima tiesiogiai patikrinti testiniais duomenimis.

## 4. Kokybės atributas

**Pasirinktas atributas:**  
**Naudojamumas.**

**Kodėl svarbus šiai sistemai:**  
„pilKura“ naudotojas dažnai programėle naudosis trumpai, pavyzdžiui, prieš pildamas degalus arba būdamas kelyje. Todėl pagrindinis kainų palyginimo ir degalinės pasirinkimo scenarijus turi būti aiškus ir nereikalauti daug nereikalingų veiksmų. Ankstesnėje naudotojų analizėje taip pat nustatyta, kad naudotojai nori paprastos sąsajos, greito kainų palyginimo ir kuo mažiau nereikalingų langų.

**Tikrinimo scenarijus ir sąlygos:**  
Naujai programėlę naudojantis naudotojas gauna pradinį ekraną, pasirenka kuro rūšį ir peržiūri tinkamiausią degalinę. Testuojamas visas pagrindinis scenarijus nuo pradžios iki rekomendacijos gavimo.

**Sėkmės kriterijus:**  
Naudotojas turi galėti pasirinkti kuro rūšį, peržiūrėti degalinių variantus ir gauti rekomendaciją ne daugiau kaip per 3 pagrindinius sąveikos veiksmus, neįskaitant sistemos atliekamo skaičiavimo.

**Numatytas projektavimo sprendimas:**  
Pagrindiniame ekrane iš karto pateikti aktualiausias degalines, aiškiai rodyti kainą ir atstumą, naudoti suprantamus kuro rūšių pavadinimus ir neleisti naudotojui pereiti per nereikalingus ekranus.

**Kaip patikrinsiu vėlesniame etape:**  
Bus atliekamas naudojamumo testas su keliais naudotojais. Jiems bus pateikta užduotis rasti tinkamiausią degalinę pagal pasirinktą kuro rūšį. Bus stebimas atliktų veiksmų skaičius, klaidos ir laikas iki rezultato.

**Sprendimo kaina arba ribojimas:**  
Paprastesnė sąsaja gali apriboti viename ekrane rodomos papildomos informacijos kiekį. Todėl detalūs statistikos ir kuro pylimų duomenys bus pateikiami atskiruose languose, kad pagrindinis pasirinkimo scenarijus liktų aiškus.

## 5. Pradinė sistemos struktūra

### Paprasta schema

```text
[Naudotojas]
      |
      | kuro rūšis + vieta
      v
[pilKura programėlė]
      |
      v
[Degalinės pasirinkimo modulis]
      |
      +----> [Degalinių duomenys]
      |
      v
[Rekomenduojama degalinė]
```

| Sistemos dalis | Atsakomybė |
|---|---|
| Naudotojo sąsaja | Priimti naudotojo pasirinktą kuro rūšį ir vietą bei parodyti degalinių informaciją ir rekomenduojamą variantą. |
| Degalinės pasirinkimo modulis | Apdoroti degalinių duomenis, palyginti kainą ir atstumą bei parinkti tinkamiausią degalinę pagal nustatytas taisykles. |
| Degalinių duomenys | Saugoti arba pateikti informacijai reikalingus degalinių duomenis: kuro kainą, vietą, atstumą ir kainos atnaujinimo laiką. |

**Planuojamos technologijos ir pasirinkimo priežastys:**  
Prototipui planuojama naudoti **TypeScript** programavimo kalbą, nes ji leidžia struktūruotai kurti tiek naudotojo sąsajos, tiek sistemos logikos dalis. Duomenims saugoti planuojama naudoti **PostgreSQL** duomenų bazę. Degalinių vietai ir atstumui apskaičiuoti planuojama naudoti **žemėlapių ir vietos nustatymo paslaugą**. Šios technologijos yra pradiniai projektavimo sprendimai ir gali būti patikslinti vėlesniuose etapuose.

## 6. AI panaudojimas

### AI rengiant šį dokumentą

Rengiant šį dokumentą buvo naudojamas **ChatGPT**. AI buvo naudojamas struktūruoti ankstesniame „pilKura“ laboratoriniame darbe pateiktą informaciją pagal naujo kursinio darbo I dalies reikalavimus ir suformuluoti pradinį projektavimo dokumento variantą.

| Priemonė ir užduotis | Ką panaudojau | Ką atmečiau arba perrašiau ir kodėl | Kaip patikrinau |
|---|---|---|---|
| ChatGPT – projektavimo dokumento rengimas | Problemos, funkcijų, pagrindinio modulio, testavimo scenarijų ir sistemos struktūros formuluotes. | Atmestos bendros ar su pagrindiniu moduliu nesusijusios formuluotės; sprendimai pritaikyti prie „pilKura“ ankstesniame darbe aprašytos idėjos. | Palyginau tekstą su ankstesniu „pilKura“ laboratoriniu darbu ir naujos užduoties reikalavimais. |

### Planuojamas AI naudojimas kuriant sistemą

**Kur ir kam naudosiu AI:**  
AI gali būti naudojamas programinio kodo idėjoms, testų pavyzdžiams, dokumentacijos juodraščiams ir klaidų analizės pasiūlymams gauti.

**Kaip tikrinsiu pasiūlymus ir sugeneruotą kodą:**  
Sugeneruotas kodas nebus laikomas teisingu vien todėl, kad jį pateikė AI. Jis bus peržiūrimas, paleidžiamas ir tikrinamas automatizuotais bei rankiniais testais. Pagrindinio modulio rezultatai bus lyginami su iš anksto nustatytais laukiamais rezultatais.

**Ar AI bus sistemos funkcionalumo dalis:**  
Ne. Pagrindinis „pilKura“ degalinės pasirinkimo modulis bus paremtas aiškiomis ir patikrinamomis taisyklėmis, todėl AI nėra būtinas jo veikimui.

## 7. Tolesnių darbų planas

| Darbas | Apčiuopiamas rezultatas | Planuojama darbų seka |
|---|---|---|
| Duomenų modelio ir pagrindinio modulio projektavimas | Apibrėžti degalinės, kuro kainos, vietos ir naudotojo duomenys bei pasirinkimo taisyklės | 1 |
| Pagrindinio modulio prototipo kūrimas | Veikiantis degalinių palyginimo ir pasirinkimo algoritmas | 2 |
| Naudotojo sąsajos kūrimas | Ekranas, kuriame galima pasirinkti kuro rūšį ir peržiūrėti rekomendaciją | 3 |
| Testavimas | Pagrindinio modulio testai ir naudojamumo patikrinimas | 4 |
| Prototipo scenarijaus paruošimas | Veikiantis demonstracinis scenarijus nuo įvesties iki rekomendacijos | 5 |

**Būsimo prototipo veikimo scenarijus:**  
Naudotojas atidaro „pilKura“, pasirenka benzino 95 kuro rūšį ir pateikia savo vietą. Sistema gauna kelių netoliese esančių degalinių duomenis, pavyzdžiui, kainą ir atstumą. Pagrindinis modulis palygina variantus pagal nustatytas taisykles ir pateikia tinkamiausią degalinę. Naudotojui parodoma degalinės pavadinimas, kuro kaina, atstumas ir kainos atnaujinimo informacija.

| Rizika arba neaiškumas | Kaip patikrinsiu arba sumažinsiu |
|---|---|
| Degalinių kainų duomenys gali būti pasenę arba ne visada prieinami. | Prototipe naudoti aiškiai pažymėtą kainos atnaujinimo laiką ir testinius duomenis; vėliau įvertinti realaus duomenų šaltinio galimybes. |
| Kainos ir atstumo kriterijai gali pateikti neintuityvią rekomendaciją. | Sukurti konfliktinius testus, kuriuose pigesnė degalinė yra gerokai toliau, ir įvertinti nustatytos taisyklės rezultatą. |
| Pagrindinis scenarijus gali būti per sudėtingas naudotojui. | Atlikti naudojamumo testą ir matuoti veiksmų skaičių bei laiką iki rekomendacijos gavimo. |