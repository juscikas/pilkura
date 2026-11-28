import { isCronAuthorized } from "@/lib/security/cron-auth";
import { NextResponse } from "next/server";
import { Client } from "pg";

function todayISO() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Vilnius",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  return year + "-" + month + "-" + day;
}

function getAdminChatId(): string {
  const chatId = process.env.LEA_ADMIN_CHAT_ID?.trim();

  if (!chatId || !/^[1-9]\d*$/.test(chatId)) {
    throw new Error("Invalid LEA_ADMIN_CHAT_ID configuration");
  }

  return chatId;
}

async function sendTelegramMessage(
  chatId: string,
  text: string
) {
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }

  const res = await fetch(
    "https://api.telegram.org/bot" + token + "/sendMessage",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    }
  );

  const data = await res.json();

  if (!res.ok || !data.ok) {
    throw new Error("Telegram reminder delivery failed");
  }
}

async function recordHeartbeat(
  client: Client,
  jobName: string,
  status: "ok" | "error",
  errorMsg?: string
) {
  await client.query(
    `INSERT INTO cron_heartbeats
      (job_name, last_run_at, last_status, last_error)
     VALUES ($1, now(), $2, $3)
     ON CONFLICT (job_name)
     DO UPDATE SET
       last_run_at = now(),
       last_status = $2,
       last_error = $3`,
    [jobName, status, errorMsg ?? null]
  );
}

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    return NextResponse.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  const client = new Client({ connectionString });

  try {
    await client.connect();

    const chatId = getAdminChatId();

    const pageRes = await fetch(
      "https://www.ena.lt/degalu-kainos-degalinese/",
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; PILK/1.0)",
        },
      }
    );

    if (!pageRes.ok) {
      throw new Error("LEA website request failed");
    }

    const html = await pageRes.text();

    const linkMatch = html.match(
      /<a[^>]+href="([^"]+)"[^>]*>[^<]*Naujausios degalų kainos \((\d{4}-\d{2}-\d{2})\)/
    );

    if (!linkMatch) {
      await recordHeartbeat(client, "lea-check", "ok");

      return NextResponse.json({
        found: false,
        reason: "Nuoroda nerasta puslapyje",
      });
    }

    const [, href, reportDate] = linkMatch;
    const today = todayISO();

    if (reportDate !== today) {
      await recordHeartbeat(client, "lea-check", "ok");

      return NextResponse.json({
        found: true,
        reportDate,
        isToday: false,
      });
    }

    const { rows } = await client.query(
      `SELECT 1
       FROM lea_reminder_log
       WHERE report_date = $1`,
      [reportDate]
    );

    if (rows.length > 0) {
      await recordHeartbeat(client, "lea-check", "ok");

      return NextResponse.json({
        found: true,
        reportDate,
        isToday: true,
        alreadyReminded: true,
      });
    }

    await sendTelegramMessage(
      chatId,
      "📊 Paskelbtas šiandienos (" +
        reportDate +
        ") LEA kainų pranešimas.\n\n" +
        "Atsisiųsk failą: " +
        href +
        "\n\n" +
        "Kai atsisiųsi, įkelk per pilkura.lt/admin/import"
    );

    await client.query(
      `INSERT INTO lea_reminder_log (report_date)
       VALUES ($1)`,
      [reportDate]
    );

    await recordHeartbeat(client, "lea-check", "ok");

    return NextResponse.json({
      found: true,
      reportDate,
      isToday: true,
      reminderSent: true,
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
      // Database connection may be unavailable.
    }

    return NextResponse.json(
      { error: "LEA check failed" },
      { status: 500 }
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}