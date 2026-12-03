"use client";

import { useState, useTransition } from "react";
import { deleteAlert, toggleAlertActive } from "./actions";
import { cleanBrandName } from "@/lib/format";
import type { UserWeights } from "@/lib/preferences/weights";
import type { RecommendationScore } from "@/lib/recommendation/types";

export type AlertRecommendation =
  | { status: "paused" }
  | { status: "empty" }
  | { status: "error" }
  | {
      status: "found";
      company: string;
      address: string;
      price: number;
      distanceKm: number;
      reportedAt: string;
      score: RecommendationScore;
      weights: UserWeights;
    };

export type AlertRow = {
  id: string;
  fuel_type: "diesel" | "petrol95" | "lpg";
  target_price: number;
  match_mode: "cheapest" | "closest" | "best_match";
  brand: string | null;
  max_radius_km: number;
  location_label: string;
  active: boolean;
  recommendation?: AlertRecommendation;
};

const FUEL_LABELS: Record<AlertRow["fuel_type"], string> = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

const MODE_LABELS: Record<AlertRow["match_mode"], string> = {
  cheapest: "Pigiausiai",
  closest: "Arčiausiai",
  best_match: "Best match",
};

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="max-w-full break-words rounded-full bg-road px-2.5 py-1 text-xs font-medium text-ink-muted">
      {children}
    </span>
  );
}

function formatReportedAt(value: string) {
  return new Intl.DateTimeFormat("lt-LT", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Vilnius",
  }).format(new Date(value));
}

function RecommendationCard({
  recommendation,
  mode,
}: {
  recommendation?: AlertRecommendation;
  mode: AlertRow["match_mode"];
}) {
  if (!recommendation) {
    return null;
  }

  if (recommendation.status === "paused") {
    return (
      <div className="rounded-xl border border-edge bg-road/40 p-3">
        <p className="text-sm text-ink-muted">
          Alertas pristabdytas. Įjunk jį, kad matytum
          rekomendaciją.
        </p>
      </div>
    );
  }

  if (recommendation.status === "error") {
    return (
      <div className="rounded-xl border border-red-500/30 p-3">
        <p className="text-sm text-red-500">
          Nepavyko apskaičiuoti rekomendacijos.
          Pabandyk atnaujinti puslapį.
        </p>
      </div>
    );
  }

  if (recommendation.status === "empty") {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-edge bg-road/40 p-3">
        <p className="text-sm font-semibold text-ink">
          Tinkamų degalinių nerasta
        </p>

        <p className="text-xs leading-relaxed text-ink-muted">
          Šiuo metu nėra degalinių, atitinkančių pasirinktą
          kainą, atstumą, tinklą ir duomenų aktualumo
          reikalavimus.
        </p>
      </div>
    );
  }

  const mapsUrl =
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(
      recommendation.company + " " + recommendation.address
    );

  const criteria = [
    {
      label: "Kaina",
      weight: recommendation.weights.price,
      score: recommendation.score.price,
    },
    {
      label: "Atstumas",
      weight: recommendation.weights.distance,
      score: recommendation.score.distance,
    },
    {
      label: "Duomenų aktualumas",
      weight: recommendation.weights.freshness,
      score: recommendation.score.freshness,
    },
  ];

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-edge bg-road/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
        Rekomenduojama degalinė
      </p>

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold text-ink">
            {cleanBrandName(recommendation.company)}
          </p>

          <p className="break-words text-xs text-ink-muted">
            {recommendation.address}
          </p>
        </div>

        <p className="shrink-0 font-display text-xl font-bold text-good">
          {recommendation.price.toFixed(3)} €/l
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge>
          📍 {recommendation.distanceKm.toFixed(1)} km
        </Badge>

        <Badge>
          {MODE_LABELS[mode]}
        </Badge>
      </div>

      <p className="text-xs text-ink-muted">
        Kaina atnaujinta:{" "}
        {formatReportedAt(recommendation.reportedAt)}
      </p>

      {mode === "best_match" && (
        <div className="flex flex-col gap-3 border-t border-edge pt-3">
          <p className="text-xs font-semibold text-ink">
            Rekomendacijos kriterijų svoriai
          </p>

          {criteria.map((criterion) => (
            <div
              key={criterion.label}
              className="flex flex-col gap-1"
            >
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-ink-muted">
                  {criterion.label}
                </span>

                <span className="font-medium text-ink">
                  {criterion.weight}%
                </span>
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-edge">
                <div
                  className="h-full rounded-full bg-route"
                  style={{
                    width: criterion.weight + "%",
                  }}
                />
              </div>
            </div>
          ))}

          <details className="text-xs text-ink-muted">
            <summary className="cursor-pointer">
              Rekomendacijos balų paaiškinimas
            </summary>

            <div className="mt-2 flex flex-col gap-1">
              {criteria.map((criterion) => (
                <div
                  key={criterion.label}
                  className="flex justify-between gap-2"
                >
                  <span>{criterion.label}</span>
                  <span>{criterion.score.toFixed(4)}</span>
                </div>
              ))}

              <div className="mt-1 flex justify-between border-t border-edge pt-2 font-semibold text-ink">
                <span>Bendras balas</span>
                <span>
                  {recommendation.score.total.toFixed(4)}
                </span>
              </div>

              <p className="mt-1 leading-relaxed">
                Mažesnis balas reiškia geresnę rekomendaciją
                pagal pasirinktus kriterijus.
              </p>
            </div>
          </details>
        </div>
      )}

      {mode === "cheapest" && (
        <p className="text-xs text-ink-muted">
          Pasirinkta mažiausią kainą siūlanti tinkama
          degalinė.
        </p>
      )}

      {mode === "closest" && (
        <p className="text-xs text-ink-muted">
          Pasirinkta arčiausiai nurodytos vietos esanti
          tinkama degalinė.
        </p>
      )}

      <a
        href={mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full border border-edge px-3 py-2 text-center text-xs font-medium text-ink transition hover:bg-road"
      >
        Atidaryti Google Maps ↗
      </a>
    </div>
  );
}

export default function AlertsList({
  alerts,
}: {
  alerts: AlertRow[];
}) {
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  function runAction(
    alertId: string,
    action: () => Promise<void>
  ) {
    setPendingId(alertId);
    setErrorMsg("");

    startTransition(async () => {
      try {
        await action();
      } catch {
        setErrorMsg(
          "Nepavyko atlikti veiksmo. Pabandyk dar kartą."
        );
      } finally {
        setPendingId(null);
      }
    });
  }

  if (alerts.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        Dar neturi nė vieno alerto — sukurk pirmą dešinėje
        esančioje formoje.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {errorMsg && (
        <p className="text-sm text-red-500">
          {errorMsg}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {alerts.map((alert) => (
          <li
            key={alert.id}
            className="flex flex-col gap-3 rounded-2xl border border-edge bg-surface p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span
                  className={
                    "mt-2 h-2.5 w-2.5 shrink-0 rounded-full " +
                    (alert.active ? "bg-good" : "bg-ink-muted")
                  }
                  title={
                    alert.active ? "Aktyvus" : "Pristabdytas"
                  }
                />

                <p className="font-display text-base font-bold text-ink">
                  {FUEL_LABELS[alert.fuel_type]} ≤{" "}
                  {Number(alert.target_price).toFixed(3)} €/l
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() =>
                    runAction(alert.id, () =>
                      toggleAlertActive(alert.id, !alert.active)
                    )
                  }
                  disabled={isPending}
                  className="rounded-full border border-edge px-3 py-1.5 text-sm text-ink transition hover:bg-road disabled:opacity-50"
                >
                  {isPending && pendingId === alert.id
                    ? "Palauk..."
                    : alert.active
                      ? "Pristabdyti"
                      : "Įjungti"}
                </button>

                <button
                  onClick={() =>
                    runAction(alert.id, () =>
                      deleteAlert(alert.id)
                    )
                  }
                  disabled={isPending}
                  className="rounded-full border border-red-300 px-3 py-1.5 text-sm text-red-500 transition hover:bg-red-50 disabled:opacity-50"
                >
                  Trinti
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pl-[22px]">
              <Badge>📍 {alert.location_label}</Badge>

              <Badge>iki {alert.max_radius_km} km</Badge>

              <Badge>{MODE_LABELS[alert.match_mode]}</Badge>

              {alert.brand && (
                <Badge>
                  {cleanBrandName(alert.brand)}
                </Badge>
              )}
            </div>

            <RecommendationCard
              recommendation={alert.recommendation}
              mode={alert.match_mode}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
