import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/roles";
import { parseLeaCsv } from "@/lib/lea/csv";
import { NextResponse } from "next/server";
import { Client } from "pg";
import { timingSafeEqual } from "crypto";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }

  return timingSafeEqual(bufA, bufB);
}

const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 15 * 60_000;
const attemptLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();

  const timestamps = (attemptLog.get(ip) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );

  timestamps.push(now);
  attemptLog.set(ip, timestamps);

  return timestamps.length > RATE_LIMIT;
}

export const maxDuration = 60;

export async function POST(request: Request) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  if (!isAdmin(user)) {
    return NextResponse.json(
      { error: "Administrator role required" },
      { status: 403 }
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")
      ?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Per daug bandymų. Palauk 15 minučių." },
      { status: 429 }
    );
  }

  const authHeader = request.headers.get("authorization");

  const providedSecret = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : "";

  const expectedSecret = process.env.ADMIN_SECRET ?? "";

  if (
    !expectedSecret ||
    !safeCompare(providedSecret, expectedSecret)
  ) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  let parsed: ReturnType<typeof parseLeaCsv>;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Failas nerastas" },
        { status: 400 }
      );
    }

    if (file.size > 4_000_000) {
      return NextResponse.json(
        { error: "CSV failas per didelis." },
        { status: 413 }
      );
    }

    parsed = parseLeaCsv(await file.text());

    const today = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Vilnius",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (parsed.fileDate > today) {
      return NextResponse.json(
        { error: "Kainų data negali būti ateityje." },
        { status: 400 }
      );
    }
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Nepavyko perskaityti failo",
      },
      { status: 400 }
    );
  }

  const { stations, fileDate } = parsed;

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    await client.query("BEGIN");

    const { rows: existingStations } = await client.query<{
      id: string;
      company: string;
      address: string;
    }>(
      "SELECT id, company, address FROM stations"
    );

    const stationIdByKey = new Map<string, string>();

    for (const row of existingStations) {
      stationIdByKey.set(
        `${row.company}|${row.address}`,
        row.id
      );
    }

    let updated = 0;
    const newStations: string[] = [];

    const priceRowsToInsert: [
      string,
      string,
      number,
      Date
    ][] = [];

    const reportedAt = new Date(fileDate);

    for (const station of stations) {
      const stationId = stationIdByKey.get(
        `${station.company}|${station.address}`
      );

      if (!stationId) {
        newStations.push(
          `${station.company} — ${station.address}`
        );
        continue;
      }

      updated++;

      for (const [fuelType, price] of Object.entries(
        station.prices
      )) {
        priceRowsToInsert.push([
          stationId,
          fuelType,
          price,
          reportedAt,
        ]);
      }
    }

    if (priceRowsToInsert.length === 0) {
      await client.query("ROLLBACK");

      return NextResponse.json(
        {
          error:
            "Nerasta kainų, kurias galima susieti su esamomis degalinėmis.",
        },
        { status: 400 }
      );
    }

    const BATCH_SIZE = 500;
    let priceRows = 0;

    for (
      let i = 0;
      i < priceRowsToInsert.length;
      i += BATCH_SIZE
    ) {
      const batch = priceRowsToInsert.slice(
        i,
        i + BATCH_SIZE
      );

      const values: string[] = [];
      const params: unknown[] = [];

      batch.forEach((row, idx) => {
        const base = idx * 4;

        values.push(
          `($${base + 1}, $${base + 2}, $${base + 3}, 'lea', $${base + 4})`
        );

        params.push(...row);
      });

      const result = await client.query(
        `INSERT INTO station_prices
          (station_id, fuel_type, price, source, reported_at)
         VALUES ${values.join(", ")}
         ON CONFLICT (station_id, fuel_type, reported_at)
         WHERE source = 'lea'
         DO UPDATE SET price = EXCLUDED.price`,
        params
      );

      priceRows += result.rowCount ?? 0;
    }

    await client.query(
      `INSERT INTO lea_reminder_log
        (report_date, imported_at)
       VALUES ($1, now())
       ON CONFLICT (report_date)
       DO UPDATE SET imported_at = now()`,
      [fileDate]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      fileDate,
      updated,
      priceRows,
      newStationsCount: newStations.length,
      newStations: newStations.slice(0, 20),
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});

    console.error("LEA import failed:", err);

    return NextResponse.json(
      { error: "Nepavyko importuoti kainų." },
      { status: 500 }
    );
  } finally {
    await client.end().catch(() => {});
  }
}