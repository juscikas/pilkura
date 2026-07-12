import { NextRequest, NextResponse } from 'next/server';

const PHOTON_URL = process.env.PHOTON_API_URL || 'http://159.69.10.93:2322';

// Paprastas in-memory rate limitas: max N užklausų per IP per minutę.
// PASTABA: kadangi Vercel serverless funkcijos yra "stateless" tarp
// iškvietimų (kiekvienas gali paleisti naują instance'ą), šitas limitas
// NĖRA 100% tikslus globaliai — bet praktiškai apsaugo nuo staigių
// vieno IP "burst" atakų per tą patį "šiltą" funkcijos instance'ą.
// Jei reikės griežtesnio apribojimo ateityje, verta pereiti prie
// Upstash Redis (turi nemokamą planą, skirtą būtent šitam).
const RATE_LIMIT = 20; // užklausų
const RATE_WINDOW_MS = 60_000; // per minutę
const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  timestamps.push(now);
  requestLog.set(ip, timestamps);

  // Apsivalymas — neleidžiam Map'ui augti be galo (retas, bet paprastas apsaugas).
  if (requestLog.size > 5000) {
    const cutoff = now - RATE_WINDOW_MS;
    for (const [key, times] of requestLog) {
      if (times.every((t) => t < cutoff)) requestLog.delete(key);
    }
  }

  return timestamps.length > RATE_LIMIT;
}

export async function GET(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Per daug užklausų, palauk minutę.' },
      { status: 429 }
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q');

  if (!query || query.length < 3) {
    return NextResponse.json({ features: [] });
  }

  try {
    const photonRes = await fetch(
      `${PHOTON_URL}/api?q=${encodeURIComponent(query)}&lang=lt&limit=8`,
      {
        signal: AbortSignal.timeout(5000),
        headers: {
          'X-Api-Key': process.env.PHOTON_API_KEY || '',
        },
      }
    );

    if (!photonRes.ok) {
      throw new Error(`Photon returned ${photonRes.status}`);
    }

    const data = await photonRes.json();

    const filtered = {
      ...data,
      features: data.features.filter(
        (f: any) => f.properties?.countrycode === 'LT'
      ),
    };

    return NextResponse.json(filtered);
  } catch (error) {
    console.error('Geocode proxy error:', error);
    return NextResponse.json({ features: [] }, { status: 200 });
  }
}