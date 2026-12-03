import { isCronAuthorized } from "@/lib/security/cron-auth";
import { NextResponse } from "next/server";
import { Client } from "pg";
import { pickWinner } from "@/lib/recommendation/recommend";
import type { RecommendationCandidate as Candidate } from "@/lib/recommendation/types";

import { toRecommendationWeights } from "@/lib/preferences/weights";

type CandidateWithPreferences = Candidate & {
  price_weight: number;
  distance_weight: number;
  freshness_weight: number;
};

const FUEL_LABELS: Record<string, string> = {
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


async function lastNotification(client: Client, alertId: string) {
  const { rows } = await client.query(
    `select station_id, price from notifications_log
     where alert_id = $1
     order by sent_at desc
     limit 1`,
    [alertId]
  );
  return rows[0] ?? null;
}

async function sendTelegramMessage(chatId: number, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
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

function formatMessage(winner: Candidate) {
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

// Įrašo/atnaujina "heartbeat" — watchdog scriptas Hetzner serveryje
// šitą lentelę tikrina, kad žinotų, ar šis cron darbas realiai veikia.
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
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const { rows: candidates } = await client.query<CandidateWithPreferences>(CANDIDATES_QUERY);

    const byAlert = new Map<string, CandidateWithPreferences[]>();
    for (const row of candidates) {
      if (!byAlert.has(row.alert_id)) byAlert.set(row.alert_id, []);
      byAlert.get(row.alert_id)!.push(row);
    }

    let sent = 0;
    let skippedUnchanged = 0;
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

      const last = await lastNotification(client, alertId);
      const unchanged =
        last &&
        last.station_id === winner.station_id &&
        Number(last.price) === Number(winner.price);

      if (unchanged) {
        skippedUnchanged++;
        continue;
      }

      const { rows: linkRows } = await client.query(
        `select chat_id from telegram_links
         where user_id = $1 and chat_id is not null`,
        [winner.user_id]
      );
      const chatId = linkRows[0]?.chat_id;

      if (!chatId) {
        skippedNoTelegram++;
        continue;
      }

      const message = formatMessage(winner);
      await sendTelegramMessage(chatId, message);

      await client.query(
        `insert into notifications_log (alert_id, station_id, price)
         values ($1, $2, $3)`,
        [alertId, winner.station_id, winner.price]
      );

      sent++;
    }

    await recordHeartbeat(client, "notify-alerts", "ok");

    return NextResponse.json({ sent, skippedUnchanged, skippedNoTelegram });
  } catch (err) {
    // Užsirašom klaidą heartbeat lentelėje PRIEŠ metant toliau — kad
    // watchdog scriptas iškart pamatytų 'error' statusą, ne tik senstantį
    // last_run_at.
    try {
      await recordHeartbeat(
        client,
        "notify-alerts",
        "error",
        err instanceof Error ? err.message : String(err)
      );
    } catch {
      // Jei net heartbeat įrašymas nepavyksta (pvz. DB visai nepasiekiama),
      // nieko daugiau padaryti negalime čia — watchdog tai pamatys kaip
      // "seną" last_run_at.
    }
    throw err;
  } finally {
    await client.end();
  }
}
