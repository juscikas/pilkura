"use client";

import { useState } from "react";
import { createAlert } from "./actions";
import AddressAutocomplete from "@/components/AddressAutocomplete";
import { cleanBrandName } from "@/lib/format";

type Brand = {
  company: string;
  station_count: number;
};

export default function AlertForm({ brands }: { brands: Brand[] }) {
  const [fuelType, setFuelType] = useState<"diesel" | "petrol95" | "lpg">(
    "diesel"
  );
  const [targetPrice, setTargetPrice] = useState("");
  const [matchMode, setMatchMode] = useState<
    "cheapest" | "closest" | "best_match"
  >("best_match");
  const [brand, setBrand] = useState("");
  const [maxRadiusKm, setMaxRadiusKm] = useState("10");

  const [locationMode, setLocationMode] = useState<"geo" | "address">(
    "address"
  );
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [geoStatus, setGeoStatus] = useState<
    "idle" | "locating" | "done" | "error"
  >("idle");
  const [addressResult, setAddressResult] = useState<
    { lat: number; lng: number; label: string } | null
  >(null);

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
      if (!addressResult) {
        setErrorMsg("Įvesk ir pasirink adresą iš sąrašo.");
        return;
      }
      lat = addressResult.lat;
      lng = addressResult.lng;
      locationLabel = addressResult.label;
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
      className="flex flex-col gap-4 rounded-2xl border border-edge bg-surface p-5 text-ink"
    >
      <h2 className="font-display text-lg font-bold text-ink">
        Naujas alertas
      </h2>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-ink-muted">
            Kuro tipas
          </label>
          <select
            value={fuelType}
            onChange={(e) => setFuelType(e.target.value as typeof fuelType)}
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-route"
          >
            <option value="diesel">Dyzelinas</option>
            <option value="petrol95">Benzinas 95</option>
            <option value="lpg">Dujos (LPG)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-ink-muted">
            Kaina iki (€/l)
          </label>
          <input
            type="number"
            step="0.001"
            min="0"
            required
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder="1.459"
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-route"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-ink-muted">Režimas</label>
        <select
          value={matchMode}
          onChange={(e) => setMatchMode(e.target.value as typeof matchMode)}
          className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-route"
        >
          <option value="best_match">Best match (kaina, atstumas, aktualumas)</option>
          <option value="cheapest">Pigiausiai</option>
          <option value="closest">Arčiausiai</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-ink-muted">
            Degalinių tinklas{" "}
            <span className="text-ink-muted/70">(nebūtina)</span>
          </label>
          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-route"
          >
            <option value="">Visi tinklai</option>
            {brands.map((b) => (
              <option key={b.company} value={b.company}>
                {cleanBrandName(b.company)} ({b.station_count})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-ink-muted">
            Max atstumas:{" "}
            <span className="font-semibold text-ink">{maxRadiusKm} km</span>
          </label>
          <input
            type="range"
            min="1"
            max="50"
            value={maxRadiusKm}
            onChange={(e) => setMaxRadiusKm(e.target.value)}
            className="mt-2 h-2 w-full cursor-pointer accent-route"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-edge bg-road/40 p-3">
        <label className="text-sm font-medium text-ink-muted">Vieta</label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="rounded-full border border-edge bg-surface px-3 py-1.5 text-sm text-ink transition hover:bg-road"
          >
            {geoStatus === "locating"
              ? "Nustatoma..."
              : "📍 Nustatyti buvimo vietą"}
          </button>
          <span className="text-sm text-ink-muted">arba įvesk adresą:</span>
        </div>

        <AddressAutocomplete
          placeholder="Įvesk adresą (gatvė, miestas)..."
          onSelect={({ lat, lng, label }) => {
            setAddressResult({ lat, lng, label });
            setLocationMode("address");
          }}
        />

        {locationMode === "geo" && geoCoords && (
          <p className="text-xs text-ink-muted">
            Naudojama tavo dabartinė vieta ({geoCoords.lat.toFixed(4)},{" "}
            {geoCoords.lng.toFixed(4)})
          </p>
        )}
        {locationMode === "address" && addressResult && (
          <p className="text-xs text-ink-muted">
            Pasirinktas adresas: {addressResult.label}
          </p>
        )}
        {geoStatus === "error" && (
          <p className="text-xs text-red-500">
            Nepavyko nustatyti buvimo vietos — įvesk adresą rankiniu būdu.
          </p>
        )}
      </div>

      {errorMsg && <p className="text-sm text-red-500">{errorMsg}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-full bg-route px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-50"
      >
        {submitting ? "Kuriama..." : "Sukurti alertą"}
      </button>
    </form>
  );
}