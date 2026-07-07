"use client";

import { useState } from "react";
import { createAlert } from "./actions";

type Municipality = {
  name: string;
  lat: number;
  lng: number;
};

export default function AlertForm({
  municipalities,
}: {
  municipalities: Municipality[];
}) {
  const [fuelType, setFuelType] = useState<"diesel" | "petrol95" | "lpg">(
    "diesel"
  );
  const [targetPrice, setTargetPrice] = useState("");
  const [matchMode, setMatchMode] = useState<
    "cheapest" | "closest" | "best_match"
  >("best_match");
  const [brand, setBrand] = useState("");
  const [maxRadiusKm, setMaxRadiusKm] = useState("10");

  // Vieta: arba geolocation (lat/lng tiesiogiai), arba pasirinkta savivaldybė iš sąrašo.
  const [locationMode, setLocationMode] = useState<"geo" | "municipality">(
    "municipality"
  );
  const [selectedMunicipality, setSelectedMunicipality] = useState(
    municipalities[0]?.name ?? ""
  );
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [geoStatus, setGeoStatus] = useState<
    "idle" | "locating" | "done" | "error"
  >("idle");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setGeoStatus("error");
      return;
    }
    setGeoStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationMode("geo");
        setGeoStatus("done");
      },
      () => setGeoStatus("error"),
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    let lat: number, lng: number, locationLabel: string;

    if (locationMode === "geo") {
      if (!geoCoords) {
        setErrorMsg("Pirma nustatyk buvimo vietą.");
        return;
      }
      lat = geoCoords.lat;
      lng = geoCoords.lng;
      locationLabel = "Mano buvimo vieta";
    } else {
      const m = municipalities.find((m) => m.name === selectedMunicipality);
      if (!m) {
        setErrorMsg("Pasirink savivaldybę.");
        return;
      }
      lat = m.lat;
      lng = m.lng;
      locationLabel = m.name;
    }

    setSubmitting(true);
    try {
      await createAlert({
        fuel_type: fuelType,
        target_price: parseFloat(targetPrice),
        match_mode: matchMode,
        brand: brand.trim() === "" ? null : brand.trim(),
        max_radius_km: parseFloat(maxRadiusKm),
        lat,
        lng,
        location_label: locationLabel,
      });
      setTargetPrice("");
      setBrand("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Nežinoma klaida.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-lg border border-neutral-200 p-5"
    >
      <h2 className="text-lg font-semibold">Naujas alertas</h2>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Kuro tipas</label>
          <select
            value={fuelType}
            onChange={(e) => setFuelType(e.target.value as typeof fuelType)}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          >
            <option value="diesel">Dyzelinas</option>
            <option value="petrol95">Benzinas 95</option>
            <option value="lpg">Dujos (LPG)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Tikslinė kaina (€/l)</label>
          <input
            type="number"
            step="0.001"
            min="0"
            required
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder="1.459"
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">Režimas</label>
        <select
          value={matchMode}
          onChange={(e) => setMatchMode(e.target.value as typeof matchMode)}
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
        >
          <option value="best_match">Best match (kaina + atstumas)</option>
          <option value="cheapest">Pigiausiai</option>
          <option value="closest">Arčiausiai</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">
            Prekės ženklas <span className="text-neutral-400">(nebūtina)</span>
          </label>
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="pvz. Neste"
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Max atstumas (km)</label>
          <input
            type="number"
            min="1"
            max="50"
            required
            value={maxRadiusKm}
            onChange={(e) => setMaxRadiusKm(e.target.value)}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-md bg-neutral-50 p-3">
        <label className="text-sm font-medium">Vieta</label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm"
          >
            {geoStatus === "locating"
              ? "Nustatoma..."
              : "📍 Nustatyti buvimo vietą"}
          </button>
          <span className="text-sm text-neutral-400">arba</span>
          <select
            value={selectedMunicipality}
            onChange={(e) => {
              setSelectedMunicipality(e.target.value);
              setLocationMode("municipality");
            }}
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm"
          >
            {municipalities.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        {locationMode === "geo" && geoCoords && (
          <p className="text-xs text-neutral-500">
            Naudojama tavo dabartinė vieta ({geoCoords.lat.toFixed(4)},{" "}
            {geoCoords.lng.toFixed(4)})
          </p>
        )}
        {geoStatus === "error" && (
          <p className="text-xs text-red-600">
            Nepavyko nustatyti buvimo vietos — pasirink savivaldybę iš sąrašo.
          </p>
        )}
      </div>

      {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {submitting ? "Kuriama..." : "Sukurti alertą"}
      </button>
    </form>
  );
}
