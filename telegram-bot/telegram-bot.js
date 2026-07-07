/**
 * PILK — telegram-bot.js
 * ============================================================
 * Klausosi Telegram žinučių (long polling — nereikia viešo
 * HTTPS adreso, veikia ir paleista lokaliame kompiuteryje).
 *
 * Flow:
 *  1. Vartotojas pilkura.lt paspaudžia "Prijungti Telegram"
 *     -> atsidaro t.me/pilKura_alerts_bot?start=<link_token>
 *  2. Telegram atsiunčia mums žinutę "/start <link_token>"
 *  3. Randam telegram_links eilutę pagal link_token, įrašom
 *     chat_id ir linked_at = now()
 *  4. Atsakom vartotojui patvirtinimo žinute
 *
 * SVARBU: šitas procesas turi VEIKTI NUOLAT (ne vienkartinis
 * paleidimas kaip notify-alerts.js) — kol jis neveikia, niekas
 * negali susieti savo Telegram paskyros. Vėliau, kai kelsi
 * projektą į serverį, šitą reiks paleisti per pm2/systemd arba
 * pakeisti į webhook režimą.
 *
 * Paleidimas:
 *   node telegram-bot.js
 *   (Ctrl+C sustabdyti)
 *
 * Reikalingi env kintamieji (.env):
 *   DATABASE_URL         - Supabase Session Pooler connection string
 *   TELEGRAM_BOT_TOKEN    - BotFather duotas tokenas
 * ============================================================
 */

require("dotenv").config();
const { Client } = require("pg");

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
if (!TOKEN) {
  console.error("TELEGRAM_BOT_TOKEN nenustatytas .env faile.");
  process.exit(1);
}

const API = `https://api.telegram.org/bot${TOKEN}`;

async function getUpdates(offset) {
  const res = await fetch(`${API}/getUpdates?timeout=30&offset=${offset}`);
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Telegram getUpdates klaida: ${JSON.stringify(data)}`);
  }
  return data.result;
}

async function sendMessage(chatId, text) {
  await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
}

async function handleStart(client, chatId, token) {
  if (!token) {
    await sendMessage(
      chatId,
      "Sveiki! Norėdami gauti pranešimus, pirma sukurkite alertą " +
        "pilkura.lt svetainėje ir paspauskite ten \"Prijungti Telegram\"."
    );
    return;
  }

  const { rows } = await client.query(
    `select user_id from telegram_links where link_token = $1`,
    [token]
  );

  if (rows.length === 0) {
    await sendMessage(
      chatId,
      "Nuoroda neteisinga arba pasibaigusi. Grįžkite į pilkura.lt ir " +
        "paspauskite \"Prijungti Telegram\" dar kartą."
    );
    return;
  }

  await client.query(
    `update telegram_links set chat_id = $1, linked_at = now() where link_token = $2`,
    [chatId, token]
  );

  await sendMessage(
    chatId,
    "✅ Sėkmingai prijungta! Nuo šiol pranešimai apie kainų pokyčius ateis čia."
  );
}

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  console.log("Telegram botas paleistas, laukiama žinučių... (Ctrl+C stabdyti)");

  let offset = 0;

  // Nuolatinis ciklas — kiekvieną kartą laukia iki 30s naujos žinutės.
  // eslint-disable-next-line no-constant-condition
  while (true) {
    let updates;
    try {
      updates = await getUpdates(offset);
    } catch (err) {
      console.error("Klaida gaunant žinutes, bandom vėl po 5s:", err.message);
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }

    for (const update of updates) {
      offset = update.update_id + 1;

      const msg = update.message;
      if (!msg || !msg.text) continue;

      const chatId = msg.chat.id;

      if (msg.text.startsWith("/start")) {
        const token = msg.text.split(" ")[1];
        try {
          await handleStart(client, chatId, token);
        } catch (err) {
          console.error("Klaida apdorojant /start:", err);
          await sendMessage(chatId, "Įvyko klaida. Bandykite vėliau.");
        }
      }
    }
  }
}

main().catch((err) => {
  console.error("telegram-bot.js klaida:", err);
  process.exit(1);
});
