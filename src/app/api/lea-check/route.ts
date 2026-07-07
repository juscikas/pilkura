import { NextResponse } from "next/server";
import { Client } from "pg";

/**
 * PILK — /api/lea-check
 * ============================================================
 * Tikrina ena.lt puslapį, ar jau paskelbtas ŠIANDIENOS LEA
 * degalų kainų pranešimas. Jei taip IR dar nepriminta šiandien —
 * siunčia Telegram žinutę su nuoroda, kad reikia atsisiųsti ir
 * įkelti failą per /admin/import.
 *
 * SVARBU: mes NEBANDOME automatiškai atsisiųsti paties SharePoint
 * failo (ta svetainė aiškiai draudžia automatinę prieigą per
 * robots.txt) — tik nuskaitome viešą ena.lt puslapio TEKSTĄ, kad
 * rastume šiandienos nuorodą, ir persiunčiame ją žmogui paspausti.
 *
 * Iškviečiamas kas valandą per išorinį scheduler'į (cron-job.org),
 * apsaugotas CRON_SECRET, kaip ir /api/notify-alerts.
 * ============================================================
 */

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

async function sendTelegramMessage(chatId: number, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pageRes = await fetch("https://www.ena.lt/degalu-kainos-degalinese/", {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; PILK/1.0)" },
  });
  const html = await pageRes.text();

  // Ieškom teksto "Naujausios degalų kainos (YYYY-MM-DD)" ir jo <a href>.
  const linkMatch = html.match(
    /<a[^>]+href="([^"]+)"[^>]*>[^<]*Naujausios degalų kainos \((\d{4}-\d{2}-\d{2})\)/
  );

  if (!linkMatch) {
    return NextResponse.json({ found: false, reason: "Nuoroda nerasta puslapyje" });
  }

  const [, href, reportDate] = linkMatch;
  const today = todayISO();

  if (reportDate !== today) {
    return NextResponse.json({ found: true, reportDate, isToday: false });
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const { rows } = await client.query(
      `select 1 from lea_reminder_log where report_date = $1`,
      [reportDate]
    );

    if (rows.length > 0) {
      return NextResponse.json({ found: true, reportDate, isToday: true, alreadyReminded: true });
    }

    // Admin'o chat_id — MVP supaprastinimas: paimam paskutinį susietą
    // (kol yra tik vienas realus vartotojas/administratorius).
    const { rows: linkRows } = await client.query(
      `select chat_id from telegram_links where chat_id is not null order by linked_at desc limit 1`
    );
    const chatId = linkRows[0]?.chat_id;

    if (chatId) {
      await sendTelegramMessage(
        chatId,
        `📊 Paskelbtas šiandienos (${reportDate}) LEA kainų pranešimas.\n\n` +
          `Atsisiųsk failą ir įkelk čia: ${href}\n\n` +
          `Kai atsisiųsi, įkelk per pilkura.lt/admin/import`
      );
    }

    await client.query(
      `insert into lea_reminder_log (report_date) values ($1)`,
      [reportDate]
    );

    return NextResponse.json({
      found: true,
      reportDate,
      isToday: true,
      reminderSent: Boolean(chatId),
    });
  } finally {
    await client.end();
  }
}