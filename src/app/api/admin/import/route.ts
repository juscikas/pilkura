import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/roles";
import { NextResponse } from "next/server";
import { Client } from "pg";
import { timingSafeEqual } from "crypto";

/**
 * PILK — /api/admin/import
 * ============================================================
 * Priima įkeltą LEA CSV failą (multipart/form-data, laukas "file"),
 * parsina ir ATNAUJINA kainas ESAMOMS degalinėms (pagal įmonę+adresą).
 *
 * SĄMONINGAI NEDAROMA čia: naujų degalinių geokodavimas/Google Places
 * paieška — tai lieka scripts/daily-update.js darbui lokaliai, nes
 * naujos degalinės pasitaiko retai ir tas procesas sudėtingesnis.
 * Ši funkcija tik praneša, jei randa NEATPAŽINTĄ (naują) degalinę,
 * kad galėtum ją apdoroti atskirai.
 * ============================================================
 */

const FUEL_MAP: Record<string, string> = {
  "Dyzelinas": "diesel",
  "95 benzinas": "petrol95",
  "SND": "lpg",
};

type ParsedStation = {
  company: string;
  municipality: string;
  address: string;
  prices: Record<string, number>;
  date: string;
};

function parseLeaCsv(text: string): { stations: ParsedStation[]; fileDate: string | null } {
  const raw = text.replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/);
  const headerIdx = lines.findIndex((l) => l.startsWith("Įmonė;"));
  if (headerIdx === -1) {
    throw new Error("Nerasta antraštės eilutė – ar tikrai LEA failas?");
  }
  const dataLines = lines.slice(headerIdx + 1).filter((l) => l.trim() !== "");

  const stations = new Map<string, ParsedStation>();
  let fileDate: string | null = null;

  for (const line of dataLines) {
    const cols = line.split(";");
    const [company, municipality, address, fuelType, priceStr, date] = cols.map(
      (c) => (c || "").trim()
    );
    if (!company || !address || !fuelType) continue;
    const fuelKey = FUEL_MAP[fuelType];
    if (!fuelKey) continue;
    const price = parseFloat(priceStr.replace(",", "."));
    if (isNaN(price) || price <= 0) continue;
    if (!fileDate) fileDate = date;

    const key = `${company}|${address}`;
    if (!stations.has(key)) {
      stations.set(key, { company, municipality, address, prices: {}, date });
    }
    stations.get(key)!.prices[fuelKey] = price;
  }
  return { stations: [...stations.values()], fileDate };
}

// Timing-safe palyginimas — apsaugo nuo teoriškai galimos "timing attack"
// (kai atakuotojas bandytų spėti slaptažodį matuodamas atsakymo laiką).
// Praktiškai žema rizika mažam projektui, bet pigu apsisaugoti.
function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    // Vis tiek atliekam palyginimą su "dummy" buferiu, kad nebūtų
    // matomo laiko skirtumo vien dėl ilgio neatitikimo.
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

// Griežtas rate limitas šitam endpoint'ui — TIK 5 bandymai per 15 min.
// per IP, nes čia tikrinamas slaptažodis (ADMIN_SECRET), ir norime
// apsisaugoti nuo "brute force" spėliojimo, ne tik nuo bendro apkrovimo.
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
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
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

  if (!expectedSecret || !safeCompare(providedSecret, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Failas nerastas" }, { status: 400 });
  }

  const text = await file.text();
  let stations: ParsedStation[];
  let fileDate: string | null;
  try {
    ({ stations, fileDate } = parseLeaCsv(text));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Nepavyko perskaityti failo" },
      { status: 400 }
    );
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const { rows: existingStations } = await client.query<{
      id: string;
      company: string;
      address: string;
    }>(`select id, company, address from stations`);

    const stationIdByKey = new Map<string, string>();
    for (const row of existingStations) {
      stationIdByKey.set(`${row.company}|${row.address}`, row.id);
    }

    let updated = 0;
    const newStations: string[] = [];
    const priceRowsToInsert: [string, string, number, Date][] = [];

    for (const s of stations) {
      const stationId = stationIdByKey.get(`${s.company}|${s.address}`);

      if (!stationId) {
        newStations.push(`${s.company} — ${s.address}`);
        continue;
      }

      updated++;
      const reportedAt = fileDate ? new Date(fileDate) : new Date();
      for (const [fuelType, price] of Object.entries(s.prices)) {
        priceRowsToInsert.push([stationId, fuelType, price, reportedAt]);
      }
    }

    const BATCH_SIZE = 500;
    let priceRows = 0;
    for (let i = 0; i < priceRowsToInsert.length; i += BATCH_SIZE) {
      const batch = priceRowsToInsert.slice(i, i + BATCH_SIZE);
      const values: string[] = [];
      const params: unknown[] = [];
      batch.forEach((row, idx) => {
        const base = idx * 4;
        values.push(`($${base + 1}, $${base + 2}, $${base + 3}, 'lea', $${base + 4})`);
        params.push(...row);
      });

      await client.query(
        `insert into station_prices (station_id, fuel_type, price, source, reported_at)
         values ${values.join(", ")}`,
        params
      );
      priceRows += batch.length;
    }

    if (fileDate) {
      await client.query(
        `insert into lea_reminder_log (report_date, imported_at)
         values ($1, now())
         on conflict (report_date) do update set imported_at = now()`,
        [fileDate]
      );
    }

    return NextResponse.json({
      fileDate,
      updated,
      priceRows,
      newStationsCount: newStations.length,
      newStations: newStations.slice(0, 20),
    });
  } finally {
    await client.end();
  }
}
