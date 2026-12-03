require("dotenv").config();
const { Client } = require("pg");
const { pickWinner } = require("../src/lib/recommendation/recommend.ts");

const { toRecommendationWeights } = require("../src/lib/preferences/weights.ts");

const DRY_RUN = process.argv.includes("--dry-run");

const FUEL_LABELS = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

const CANDIDATES_QUERY = `
  select
    a.id            as alert_id,
    a.user_id,
    coalesce(up.price_weight, 60) as price_weight,
    coalesce(up.distance_weight, 30) as distance_weight,
    coalesce(up.freshness_weight, 10) as freshness_weight,
    a.match_mode,
    a.fuel_type,
    a.target_price,
    s.id            as station_id,
    s.company,
    s.address,
    s.municipality,
    cp.price,
    cp.reported_at,
    st_distance(a.location, s.location) / 1000.0 as distance_km
  from alerts a
  left join public.user_preferences up
    on up.user_id = a.user_id
  join stations s
    on st_dwithin(a.location, s.location, a.max_radius_km * 1000)
  join current_prices cp
    on cp.station_id = s.id
   and cp.fuel_type = a.fuel_type
  where a.active = true
    and cp.price <= a.target_price
    and cp.price > 0
    and cp.reported_at >= now() - interval '7 days'
    and cp.reported_at <= now()
    and (a.brand is null or s.company = a.brand)
`;


async function alreadyNotifiedToday(client, alertId) {
  const { rows } = await client.query(
    `select 1 from notifications_log
     where alert_id = $1 and sent_at::date = current_date
     limit 1`,
    [alertId]
  );
  return rows.length > 0;
}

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

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const { rows: candidates } = await client.query(CANDIDATES_QUERY);

    const byAlert = new Map();
    for (const row of candidates) {
      if (!byAlert.has(row.alert_id)) byAlert.set(row.alert_id, []);
      byAlert.get(row.alert_id).push(row);
    }

    let sent = 0;
    let skippedAlreadyNotified = 0;
    let skippedNoTelegram = 0;

    for (const [alertId, group] of byAlert) {
      const preferences = group[0];

      const winner = pickWinner(
        group,
        preferences.match_mode,
        {
          weights: toRecommendationWeights({
            price: preferences.price_weight,
            distance: preferences.distance_weight,
            freshness: preferences.freshness_weight,
          }),
        }
      );
      if (!winner) continue;

      if (await alreadyNotifiedToday(client, alertId)) {
        skippedAlreadyNotified++;
        continue;
      }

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
        skippedNoTelegram++;
        continue;
      }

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
