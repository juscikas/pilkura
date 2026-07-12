import { NextResponse } from "next/server";
import { Client } from "pg";

/**
 * Telegram webhook — pakeičia atskirą telegram-bot.js long-polling
 * scriptą. Telegram PATS iškviečia šitą adresą kiekvieną kartą, kai
 * vartotojas parašo botui — nereikia jokio nuolat veikiančio proceso,
 * Vercel serverless funkcija "pabunda" tik kai reikia.
 *
 * Nustatymas (VIENĄ kartą, po deploy'aus) — SVARBU: dabar su secret_token,
 * kad niekas kitas negalėtų siųsti "netikrų" atnaujinimų į šitą endpoint'ą:
 *   https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://pilkura.lt/api/telegram-webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>
 *
 * Reikalingi env kintamieji (Vercel projekto nustatymuose):
 *   DATABASE_URL             - Supabase Session/Transaction Pooler connection string
 *   TELEGRAM_BOT_TOKEN        - BotFather duotas tokenas
 *   TELEGRAM_WEBHOOK_SECRET   - atsitiktinė eilutė, kurią PATS sugalvoji
 *                               (pvz. `openssl rand -hex 32`), naudojama
 *                               patikrinti, kad užklausa tikrai iš Telegram.
 *
 * SVARBU: šitas handler'is VISADA turi grąžinti 200 Telegram'ui, net jei
 * vidinė logika (DB ryšys ir pan.) nepavyksta — kitaip Telegram laiko
 * webhook'ą "sugedusiu" ir atideda pakartotinius bandymus su vis
 * didėjančiu delsimu, todėl viskas atrodo "užstrigę".
 */

const FUEL_LABELS: Record<string, string> = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

async function sendMessage(chatId: number, text: string) {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
  } catch (err) {
    console.error("[telegram-webhook] sendMessage klaida:", err);
  }
}

async function handleStart(chatId: number, text: string) {
  const token = text.split(" ")[1];

  if (!token) {
    await sendMessage(
      chatId,
      "Sveiki! Norėdami gauti pranešimus, pirma sukurkite alertą " +
        "pilkura.lt svetainėje ir paspauskite ten \"Prijungti Telegram\"."
    );
    return;
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();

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
  } catch (err) {
    // Užsirašom TIKRĄ klaidą Vercel loguose, kad kitą kartą matytume,
    // kas konkrečiai nepavyko (DB ryšys, užklausa, ir t.t.), bet
    // vartotojui bent parašom, kad kažkas nepavyko, o ne tylime.
    console.error("[telegram-webhook] DB klaida /start apdorojime:", err);
    await sendMessage(
      chatId,
      "Įvyko laikina klaida jungiant. Pabandykite dar kartą po kelių minučių."
    );
  } finally {
    try {
      await client.end();
    } catch {
      // Ryšio uždarymo klaidą ignoruojam — nesvarbu, jei jis jau ir
      // taip nutrūkęs dėl ankstesnės klaidos.
    }
  }
}

export async function POST(request: Request) {
  // Telegram siunčia šitą header'į kiekvienam webhook iškvietimui, jei
  // secret_token buvo nurodytas registruojant webhook'ą (žr. komentarą
  // viršuje). Jei header'io nėra arba jis neteisingas — užklausa NĖRA iš
  // Telegram, ir mes ją iš karto atmetame, negaišdami laiko DB ryšiui.
  const secretHeader = request.headers.get("x-telegram-bot-api-secret-token");
  if (secretHeader !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    const update = await request.json();
    const msg = update?.message;

    if (!msg?.text) {
      return NextResponse.json({ ok: true });
    }

    const chatId: number = msg.chat.id;

    if (msg.text.startsWith("/start")) {
      await handleStart(chatId, msg.text);
    }
  } catch (err) {
    // Bet kokia netikėta klaida (pvz. blogas JSON) — užsirašom, bet
    // VIS TIEK grąžinam 200, kad Telegram nebandytų kartoti be galo.
    console.error("[telegram-webhook] Netikėta klaida:", err);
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