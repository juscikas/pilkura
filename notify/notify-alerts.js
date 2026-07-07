/**
 * PILK — notify-alerts.js
 * ============================================================
 * Paleidžiamas KASDIEN po daily-update.js (kai kainos jau atnaujintos).
 *
 * Logika:
 * 1. Kiekvienam AKTYVIAM alertui randam KVALIFIKUOJANČIAS stoteles:
 *    - stotelė yra a.max_radius_km spinduliu nuo alerto vietos
 *    - to paties kuro tipo kaina <= a.target_price
 *    - jei a.brand nustatytas, stotelė turi priklausyti tam tinklui
 * 2. Iš kvalifikuojančių renkam VIENĄ pagal a.match_mode:
 *    - cheapest    -> absoliučiai žemiausia kaina (lygiosios: artimesnė)
 *    - closest     -> mažiausias atstumas (lygiosios: pigesnė)
 *    - best_match  -> mažiausias normalizuotas (kaina+atstumas) balas
 * 3. Prieš siunčiant tikrinam notifications_log — jei ŠIAM alertui
 *    pranešimas jau išsiųstas ŠIANDIEN, nebesiunčiam antro (max 1/dieną).
 * 4. Siunčiam Telegram žinutę per telegram_links.chat_id. Į
 *    notifications_log rašom TIK po sėkmingo išsiuntimo (jei
 *    Telegram dar nesusietas arba siuntimas nepavyko, nieko
 *    nerašom — kitą kartą scriptas pabandys vėl).
 *
 * Paleidimas:
 *   node notify-alerts.js            -> realiai siunčia ir rašo į DB
 *   node notify-alerts.js --dry-run  -> tik parodo konsolėje, nieko nekeičia DB/Telegram
 *
 * Reikalingi env kintamieji (.env arba shell):
 *   DATABASE_URL        - Supabase Session Pooler connection string
 *   TELEGRAM_BOT_TOKEN   - BotFather duotas tokenas (nebūtinas --dry-run metu)
 * ============================================================
 */

require("dotenv").config();
const { Client } = require("pg");

const DRY_RUN = process.argv.includes("--dry-run");

const FUEL_LABELS = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

// ------------------------------------------------------------
// 1) KANDIDATŲ UŽKLAUSA — visos (alertas, stotelė) poros, kurios
//    atitinka atstumo/kainos/brand filtrus.
// ------------------------------------------------------------
const CANDIDATES_QUERY = `
  select
    a.id            as alert_id,
    a.user_id,
    a.match_mode,
    a.fuel_type,
    a.target_price,
    s.id            as station_id,
    s.company,
    s.address,
    s.municipality,
    cp.price,
    st_distance(a.location, s.location) / 1000.0 as distance_km
  from alerts a
  join stations s
    on st_dwithin(a.location, s.location, a.max_radius_km * 1000)
  join current_prices cp
    on cp.station_id = s.id
   and cp.fuel_type = a.fuel_type
  where a.active = true
    and cp.price <= a.target_price
    and (a.brand is null or s.company = a.brand)
`;

// ------------------------------------------------------------
// 2) IŠ KANDIDATŲ SĄRAŠO PARENKAM LAIMĖTOJĄ PAGAL match_mode
// ------------------------------------------------------------
function pickWinner(candidates, matchMode) {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  if (matchMode === "cheapest") {
    return [...candidates].sort(
      (a, b) => a.price - b.price || a.distance_km - b.distance_km
    )[0];
  }

  if (matchMode === "closest") {
    return [...candidates].sort(
      (a, b) => a.distance_km - b.distance_km || a.price - b.price
    )[0];
  }

  // best_match: normalizuotas (0..1) kainos + atstumo balas grupėje.
  const prices = candidates.map((c) => c.price);
  const distances = candidates.map((c) => c.distance_km);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const minDist = Math.min(...distances);
  const maxDist = Math.max(...distances);

  const norm = (value, min, max) => (max === min ? 0 : (value - min) / (max - min));

  let best = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    const score =
      norm(c.price, minPrice, maxPrice) + norm(c.distance_km, minDist, maxDist);
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

// ------------------------------------------------------------
// 3) AR ŠIAM ALERTUI JAU SIŲSTA ŠIANDIEN?
// ------------------------------------------------------------
async function alreadyNotifiedToday(client, alertId) {
  const { rows } = await client.query(
    `select 1 from notifications_log
     where alert_id = $1 and sent_at::date = current_date
     limit 1`,
    [alertId]
  );
  return rows.length > 0;
}

// ------------------------------------------------------------
// 4) TELEGRAM ŽINUTĖS SIUNTIMAS
// ------------------------------------------------------------
async function sendTelegramMessage(chatId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN nenustatytas.");
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Telegram API klaida: ${JSON.stringify(data)}`);
  }
}

function formatMessage(winner) {
  const fuelLabel = FUEL_LABELS[winner.fuel_type] ?? winner.fuel_type;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${winner.company} ${winner.address}`
  )}`;
  return (
    `⛽ <b>${winner.company}</b> — ${winner.address}\n` +
    `${fuelLabel}: <b>${Number(winner.price).toFixed(3)} €/l</b>\n` +
    `Atstumas: ${winner.distance_km.toFixed(1)} km\n` +
    `${mapsUrl}`
  );
}

// ------------------------------------------------------------
// MAIN
// ------------------------------------------------------------
async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const { rows: candidates } = await client.query(CANDIDATES_QUERY);

    // Grupuojam kandidatus pagal alert_id.
    const byAlert = new Map();
    for (const row of candidates) {
      if (!byAlert.has(row.alert_id)) byAlert.set(row.alert_id, []);
      byAlert.get(row.alert_id).push(row);
    }

    let sent = 0;
    let skippedAlreadyNotified = 0;
    let skippedNoTelegram = 0;

    for (const [alertId, group] of byAlert) {
      const winner = pickWinner(group, group[0].match_mode);
      if (!winner) continue;

      if (await alreadyNotifiedToday(client, alertId)) {
        skippedAlreadyNotified++;
        continue;
      }

      // Ar vartotojas susiejęs Telegram?
      const { rows: linkRows } = await client.query(
        `select chat_id from telegram_links
         where user_id = $1 and chat_id is not null`,
        [winner.user_id]
      );
      const chatId = linkRows[0]?.chat_id;

      const message = formatMessage(winner);

      if (DRY_RUN) {
        console.log(`[DRY RUN] Alertas ${alertId} -> stotelė ${winner.station_id}`);
        console.log(message.replace(/<\/?b>/g, ""));
        console.log("---");
        continue;
      }

      if (!chatId) {
        // Telegram dar nesusietas — nerašom į notifications_log, kad
        // rytoj scriptas vėl pabandytų (kai vartotojas galbūt jau
        // bus susiejęs Telegram).
        skippedNoTelegram++;
        continue;
      }

      // Siunčiam PIRMA — į notifications_log rašom TIK po sėkmingo
      // išsiuntimo, kad klaida (pvz. netinkamas tokenas, tinklo
      // problema) nepaliktų klaidingo "jau siųsta" žymėjimo.
      await sendTelegramMessage(chatId, message);

      await client.query(
        `insert into notifications_log (alert_id, station_id, price)
         values ($1, $2, $3)`,
        [alertId, winner.station_id, winner.price]
      );

      sent++;
    }

    console.log(
      `Baigta. Išsiųsta: ${sent}. Praleista (jau siųsta šiandien): ` +
        `${skippedAlreadyNotified}. Praleista (Telegram nesusietas): ${skippedNoTelegram}.`
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("notify-alerts.js klaida:", err);
  process.exit(1);
});
