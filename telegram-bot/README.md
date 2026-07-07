# PILK — Telegram bot

Susieja Supabase Auth vartotoją su Telegram `chat_id`, kad
`notify-alerts.js` žinotų, kam siųsti pranešimus.

## Paleidimas

1. `npm install`
2. Nukopijuok `.env.example` → `.env`, įrašyk savo tikrą Supabase
   slaptažodį `DATABASE_URL` eilutėje (`TELEGRAM_BOT_TOKEN` jau įrašytas).
3. `npm start` (arba `node telegram-bot.js`)

Kol scriptas veikia, terminale matysi:
```
Telegram botas paleistas, laukiama žinučių... (Ctrl+C stabdyti)
```

## Kaip testuoti

1. Paleisk `pilk-web` (`npm run dev`), prisijunk, `/alerts` puslapyje
   paspausk "Prijungti Telegram".
2. Atsidarys Telegram su `/start <kodas>` žinute — paspausk "Start"
   (arba nusiųsk žinutę, jei automatiškai neišsiuntė).
3. Bot turėtų atsakyti "✅ Sėkmingai prijungta!".
4. `pilk-web` puslapyje paspausk "Patikrinti dar kartą" — kortelė
   turėtų pasikeisti į žalią "Telegram prijungtas".

## SVARBU — šitas procesas turi veikti NUOLAT

Skirtingai nuo `notify-alerts.js` (kuris paleidžiamas kartą per dieną
ir baigia darbą), šitas botas turi **veikti be pertrūkio** — kol jis
išjungtas, niekas negali susieti savo Telegram paskyros. Dabar tinka
paleisti terminale lokaliai testavimui, bet kai kelsi projektą į
realią produkciją, reikės arba:
- paleisti per procesų tvarkyklę (pvz. `pm2 start telegram-bot.js`)
  serveryje, kuris veikia nuolat, arba
- perrašyti į **webhook** režimą (Telegram pats siunčia žinutes į tavo
  serverio adresą, vietoj to, kad botas nuolat klaustų "ar yra kas
  naujo") — efektyviau produkcijai, bet reikia viešo HTTPS endpoint'o.
