"use client";

import { useState, useTransition } from "react";
import { deleteAlert, toggleAlertActive } from "./actions";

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

export default function AlertsList({ alerts }: { alerts: AlertRow[] }) {
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);

  if (alerts.length === 0) {
    return (
      <p className="text-sm text-neutral-500">
        Dar neturi nė vieno alerto — sukurk pirmą dešinėje esančioje formoje.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {alerts.map((alert) => (
        <li
          key={alert.id}
          className="flex items-center justify-between rounded-lg border border-neutral-200 p-4"
        >
          <div>
            <p className="font-medium">
              {FUEL_LABELS[alert.fuel_type]} ≤ {alert.target_price.toFixed(3)}{" "}
              €/l
            </p>
            <p className="text-sm text-neutral-500">
              {alert.location_label} · iki {alert.max_radius_km} km ·{" "}
              {MODE_LABELS[alert.match_mode]}
              {alert.brand ? ` · ${alert.brand}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setPendingId(alert.id);
                startTransition(async () => {
                  await toggleAlertActive(alert.id, !alert.active);
                  setPendingId(null);
                });
              }}
              disabled={isPending && pendingId === alert.id}
              className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm"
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
              className="rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-600"
            >
              Trinti
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
