import { createClient } from "@/lib/supabase/server";
import ThemeToggle from "@/components/ThemeToggle";
import { cleanBrandName, formatRelativeTime } from "@/lib/format";
import Link from "next/link";

type CheapestStation = {
  fuel_type: "diesel" | "petrol95" | "lpg";
  company: string;
  address: string;
  municipality: string;
  price: number;
  reported_at: string;
};

const FUEL_LABELS: Record<CheapestStation["fuel_type"], string> = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

function mapsUrl(company: string, address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${company} ${address}`
  )}`;
}

export default async function HomePage() {
  const supabase = await createClient();

  const [{ data: user }, { data: stations }] = await Promise.all([
    supabase.auth.getUser().then((r) => ({ data: r.data.user })),
    supabase.rpc("get_cheapest_stations", { p_limit: 5 }),
  ]);

  const grouped: Record<string, CheapestStation[]> = {
    diesel: [],
    petrol95: [],
    lpg: [],
  };
  for (const s of (stations as CheapestStation[]) ?? []) {
    grouped[s.fuel_type]?.push(s);
  }

  return (
    <main className="flex min-h-screen flex-col">
      {/* Nav */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
        <Link
          href="/"
          className="text-lg font-semibold tracking-tight text-ink"
        >
          pilKura
        </Link>
        <div className="flex items-center gap-4">
          <ThemeToggle />
          {user ? (
            <Link
              href="/alerts"
              className="text-sm font-medium text-ink transition hover:text-ink-muted"
            >
              Mano alertai
            </Link>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-road transition hover:opacity-80"
            >
              Prisijungti
            </Link>
          )}
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto w-full max-w-3xl px-6 pb-16 pt-8 text-center sm:pt-16">
        <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-6xl">
          Pigiausias kuras
          <br />
          Lietuvoje. Dabar.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-ink-muted">
          753 degalinės, kainos atnaujinamos kasdien. Peržiūra be
          registracijos — susikurk paskyrą tik jei nori automatinių
          pranešimų.
        </p>
      </section>

      {/* Kainos */}
      <section className="mx-auto w-full max-w-5xl px-6 pb-20">
        <div className="grid gap-6 sm:grid-cols-3">
          {(["diesel", "petrol95", "lpg"] as const).map((fuelType) => (
            <div
              key={fuelType}
              className="rounded-2xl border border-edge bg-surface p-5"
            >
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                {FUEL_LABELS[fuelType]}
              </h2>
              <ul className="flex flex-col gap-4">
                {grouped[fuelType].length === 0 && (
                  <li className="text-sm text-ink-muted">Nėra duomenų.</li>
                )}
                {grouped[fuelType].map((s, i) => (
                  <li key={i} className="flex flex-col gap-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium text-ink">
                        {cleanBrandName(s.company)}
                      </span>
                      <span className="shrink-0 font-mono text-lg font-bold tabular-nums text-ink">
                        {s.price.toFixed(3)} €
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                      <a
                        href={mapsUrl(s.company, s.address)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate underline decoration-edge underline-offset-2 hover:text-route"
                      >
                        {s.address}
                      </a>
                      <span className="shrink-0">
                        {formatRelativeTime(s.reported_at)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section className="mx-auto w-full max-w-3xl px-6 pb-24">
          <div className="rounded-2xl border border-edge bg-surface p-8 text-center">
            <h3 className="text-xl font-semibold text-ink">
              Nori pranešimo, kai kaina nukris tavo rajone?
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
              Nustatyk tikslinę kainą, vietą ir spindulį — gausi Telegram
              pranešimą, vos tik netoliese esanti degalinė atpigs iki tavo
              nurodytos ribos.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block rounded-full bg-route px-6 py-2.5 text-sm font-medium text-white transition hover:brightness-110"
            >
              Susikurti nemokamą paskyrą
            </Link>
          </div>
        </section>
      )}

      <footer className="mx-auto w-full max-w-5xl px-6 py-8 text-center text-xs text-ink-muted">
        © 2026 pilKura
      </footer>
    </main>
  );
}