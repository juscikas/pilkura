import { NextRequest, NextResponse } from 'next/server';

const PHOTON_URL = process.env.PHOTON_API_URL || 'http://159.69.10.93:2322';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q');

  if (!query || query.length < 3) {
    return NextResponse.json({ features: [] });
  }

  try {
    const photonRes = await fetch(
      `${PHOTON_URL}/api?q=${encodeURIComponent(query)}&lang=lt&limit=8`,
      { signal: AbortSignal.timeout(5000) }
    );

    if (!photonRes.ok) {
      throw new Error(`Photon returned ${photonRes.status}`);
    }

    const data = await photonRes.json();

    // Filtruojam TIK Lietuvos rezultatus (indeksas apima ir Estiją/Latviją)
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