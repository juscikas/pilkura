"use client";
import { useState, useTransition } from "react";
import { deleteAlert, toggleAlertActive } from "./actions";
import { cleanBrandName } from "@/lib/format";

export type AlertRow = {
  id: string;
  fuel_type: "diesel" | "petrol95" | "lpg";
  target_price: number;
  match_mode: "cheapest" | "closest" | "best_match";
  brand: string | null;
  max_radius_km: number;
  location_label: string;
  active: boolean;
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

export default function AlertsList({ alerts }: { alerts: AlertRow[] }) {
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);

  if (alerts.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        Dar neturi nė vieno alerto — sukurk pirmą dešinėje esančioje formoje.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {alerts.map((alert) => (
        <li
          key={alert.id}
          className="flex flex-col gap-3 rounded-2xl border border-edge bg-surface p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${
                  alert.active ? "bg-good" : "bg-ink-muted"
                }`}
                title={alert.active ? "Aktyvus" : "Pristabdytas"}
              />
              <p className="font-display text-base font-bold text-ink">
                {FUEL_LABELS[alert.fuel_type]} ≤{" "}
                {alert.target_price.toFixed(3)} €/l
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => {
                  setPendingId(alert.id);
                  startTransition(async () => {
                    await toggleAlertActive(alert.id, !alert.active);
                    setPendingId(null);
                  });
                }}
                disabled={isPending && pendingId === alert.id}
                className="rounded-full border border-edge px-3 py-1.5 text-sm text-ink transition hover:bg-road disabled:opacity-50"
              >
                {alert.active ? "Pristabdyti" : "Įjungti"}
              </button>
              <button
                onClick={() => {
                  setPendingId(alert.id);
                  startTransition(async () => {
                    await deleteAlert(alert.id);
                    setPendingId(null);
                  });
                }}
                disabled={isPending && pendingId === alert.id}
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
            {alert.brand && <Badge>{cleanBrandName(alert.brand)}</Badge>}
          </div>
        </li>
      ))}
    </ul>
  );
}