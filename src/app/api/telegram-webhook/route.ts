import { NextResponse } from "next/server";
import { Client } from "pg";

/**
 * Telegram webhook — pakeičia atskirą telegram-bot.js long-polling
 * scriptą. Telegram PATS iškviečia šitą adresą kiekvieną kartą, kai
 * vartotojas parašo botui — nereikia jokio nuolat veikiančio proceso,
 * Vercel serverless funkcija "pabunda" tik kai reikia.
 *
 * Nustatymas (VIENĄ kartą, po deploy'aus):
 *   https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://pilkura.lt/api/telegram-webhook
 *
 * Reikalingi env kintamieji (Vercel projekto nustatymuose):
 *   DATABASE_URL        - Supabase Session Pooler connection string
 *   TELEGRAM_BOT_TOKEN   - BotFather duotas tokenas
 */

const FUEL_LABELS: Record<string, string> = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

async function sendMessage(chatId: number, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
}

export async function POST(request: Request) {
  const update = await request.json();
  const msg = update?.message;

  // Telegram webhook'ui VISADA turime atsakyti 200 greitai, net jei
  // žinutė mums neįdomi — kitaip Telegram bandys siųsti pakartotinai.
  if (!msg?.text) {
    return NextResponse.json({ ok: true });
  }

  const chatId: number = msg.chat.id;

  if (msg.text.startsWith("/start")) {
    const token = msg.text.split(" ")[1];

    if (!token) {
      await sendMessage(
        chatId,
        "Sveiki! Norėdami gauti pranešimus, pirma sukurkite alertą " +
          "pilkura.lt svetainėje ir paspauskite ten \"Prijungti Telegram\"."
      );
      return NextResponse.json({ ok: true });
    }

    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    try {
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
      } else {
        await client.query(
          `update telegram_links set chat_id = $1, linked_at = now() where link_token = $2`,
          [chatId, token]
        );
        await sendMessage(
          chatId,
          "✅ Sėkmingai prijungta! Nuo šiol pranešimai apie kainų pokyčius ateis čia."
        );
      }
    } finally {
      await client.end();
    }
  }

  return NextResponse.json({ ok: true });
}

// Naudinga rankiniu būdu patikrinti, ar webhook adresas apskritai
// pasiekiamas (atidarius jį naršyklėje turėtų grąžinti šitą tekstą).
export async function GET() {
  return NextResponse.json({
    status: "PILK Telegram webhook veikia. Šis endpoint'as priima tik POST užklausas iš Telegram.",
  });
}