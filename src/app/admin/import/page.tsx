"use client";
import { useState } from "react";
type Result = {
  fileDate: string | null;
  updated: number;
  priceRows: number;
  newStationsCount: number;
  newStations: string[];
};
export default function AdminImportPage() {
  const [secret, setSecret] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">(
    "idle"
  );
  const [result, setResult] = useState<Result | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setStatus("uploading");
    setErrorMsg("");
    const formData = new FormData();
    formData.append("file", file);
    try {
      // SVARBU: secret dabar siunčiamas per Authorization header, NE URL
      // query parametre — URL parametrai patenka į serverio logus,
      // naršyklės istoriją ir kitas vietas, kur slaptažodis neturėtų būti.
      const res = await fetch(`/api/admin/import`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setErrorMsg(data.error ?? "Nežinoma klaida");
        return;
      }
      setResult(data);
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Nežinoma klaida");
    }
  }
  return (
    <main className="mx-auto max-w-lg px-6 py-10">
      <h1 className="mb-2 text-2xl font-semibold">LEA kainų importas</h1>
      <p className="mb-6 text-sm text-neutral-500">
        Įkelk šiandien atsisiųstą LEA CSV failą — sistema atnaujins kainas
        esamoms degalinėms.
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Admin slaptažodis</label>
          <input
            type="password"
            required
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">CSV failas</label>
          <input
            type="file"
            accept=".csv"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={status === "uploading"}
          className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {status === "uploading" ? "Importuojama..." : "Importuoti"}
        </button>
        {status === "error" && (
          <p className="text-sm text-red-600">{errorMsg}</p>
        )}
      </form>
      {status === "done" && result && (
        <div className="mt-6 rounded-md border border-green-200 bg-green-50 p-4 text-sm">
          <p className="font-medium">✅ Importas baigtas ({result.fileDate})</p>
          <p>Atnaujinta degalinių: {result.updated}</p>
          <p>Įrašyta kainų eilučių: {result.priceRows}</p>
          {result.newStationsCount > 0 && (
            <div className="mt-2">
              <p className="font-medium text-amber-700">
                ⚠️ Rasta {result.newStationsCount} neatpažintų (naujų) degalinių
                — jas reikės pridėti atskirai per{" "}
                <code>scripts/daily-update.js</code>:
              </p>
              <ul className="mt-1 list-disc pl-5">
                {result.newStations.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </main>
  );
}