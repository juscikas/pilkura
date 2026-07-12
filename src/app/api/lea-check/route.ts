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

async function recordHeartbeat(
  client: Client,
  jobName: string,
  status: "ok" | "error",
  errorMsg?: string
) {
  await client.query(
    `insert into cron_heartbeats (job_name, last_run_at, last_status, last_error)
     values ($1, now(), $2, $3)
     on conflict (job_name)
     do update set last_run_at = now(), last_status = $2, last_error = $3`,
    [jobName, status, errorMsg ?? null]
  );
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // DB ryšys atidaromas ANKSTI (ne tik lea-check specifinei logikai), kad
  // galėtume įrašyti heartbeat net jei ena.lt scraping'as suluš.
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const pageRes = await fetch("https://www.ena.lt/degalu-kainos-degalinese/", {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; PILK/1.0)" },
    });
    const html = await pageRes.text();
    const linkMatch = html.match(
      /<a[^>]+href="([^"]+)"[^>]*>[^<]*Naujausios degalų kainos \((\d{4}-\d{2}-\d{2})\)/
    );

    if (!linkMatch) {
      await recordHeartbeat(client, "lea-check", "ok");
      return NextResponse.json({ found: false, reason: "Nuoroda nerasta puslapyje" });
    }

    const [, href, reportDate] = linkMatch;
    const today = todayISO();
    if (reportDate !== today) {
      await recordHeartbeat(client, "lea-check", "ok");
      return NextResponse.json({ found: true, reportDate, isToday: false });
    }

    const { rows } = await client.query(
      `select 1 from lea_reminder_log where report_date = $1`,
      [reportDate]
    );
    if (rows.length > 0) {
      await recordHeartbeat(client, "lea-check", "ok");
      return NextResponse.json({ found: true, reportDate, isToday: true, alreadyReminded: true });
    }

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

    await recordHeartbeat(client, "lea-check", "ok");

    return NextResponse.json({
      found: true,
      reportDate,
      isToday: true,
      reminderSent: Boolean(chatId),
    });
  } catch (err) {
    try {
      await recordHeartbeat(
        client,
        "lea-check",
        "error",
        err instanceof Error ? err.message : String(err)
      );
    } catch {
      // DB visai nepasiekiama — watchdog tai pamatys per pasenusį last_run_at.
    }
    throw err;
  } finally {
    await client.end();
  }
}