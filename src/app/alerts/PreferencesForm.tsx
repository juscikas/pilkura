"use client";

import { useState, useTransition } from "react";
import { updatePreferences } from "./preferences-actions";
import {
  DEFAULT_USER_WEIGHTS,
  validateWeights,
  type UserWeights,
} from "@/lib/preferences/weights";

const CRITERIA = [
  { key: "price", label: "Kaina" },
  { key: "distance", label: "Atstumas" },
  { key: "freshness", label: "Duomenų aktualumas" },
] as const;

export default function PreferencesForm({
  initialWeights,
}: {
  initialWeights: UserWeights;
}) {
  const [weights, setWeights] = useState(initialWeights);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const total =
    weights.price +
    weights.distance +
    weights.freshness;

  const valid = validateWeights(weights);

  function handleSave() {
    if (!valid) return;

    setMessage("");

    startTransition(async () => {
      try {
        await updatePreferences(weights);
        setIsError(false);
        setMessage("Nustatymai išsaugoti.");
      } catch {
        setIsError(true);
        setMessage("Nepavyko išsaugoti nustatymų.");
      }
    });
  }

  return (
    <details className="mb-6 rounded-2xl border border-edge bg-surface p-5">
      <summary className="cursor-pointer font-semibold text-ink">
        Rekomendacijų nustatymai
      </summary>

      <div className="mt-4 flex flex-col gap-4">
        <p className="text-sm text-ink-muted">
          Pasirink kriterijų svarbą Best match režimui.
          Bendra svorių suma turi būti 100 %.
        </p>

        {CRITERIA.map(({ key, label }) => (
          <label key={key} className="flex flex-col gap-2">
            <span className="flex justify-between text-sm text-ink">
              <span>{label}</span>
              <strong>{weights[key]} %</strong>
            </span>

            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={weights[key]}
              disabled={isPending}
              onChange={(e) => {
                setWeights((previous) => ({
                  ...previous,
                  [key]: Number(e.target.value),
                }));
                setMessage("");
              }}
              className="w-full accent-current"
            />
          </label>
        ))}

        <p className={
          "text-sm font-semibold " +
          (valid ? "text-good" : "text-red-500")
        }>
          Bendra suma: {total} %
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!valid || isPending}
            onClick={handleSave}
            className="rounded-full bg-route px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {isPending ? "Saugoma..." : "Išsaugoti"}
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setWeights({ ...DEFAULT_USER_WEIGHTS });
              setMessage("");
            }}
            className="rounded-full border border-edge px-4 py-2 text-sm text-ink"
          >
            Atkurti numatytuosius
          </button>
        </div>

        {message && (
          <p
            role="status"
            className={
              "text-sm " +
              (isError ? "text-red-500" : "text-good")
            }
          >
            {message}
          </p>
        )}
      </div>
    </details>
  );
}