"use client";

import { useState } from "react";
import { extractLatestLeaCsv } from "@/lib/lea/csv";

type Result = {
  fileDate: string | null;
  updated: number;
  priceRows: number;
  newStationsCount: number;
  newStations: string[];
};

type FileSummary = {
  fileDate: string;
  totalRows: number;
  selectedRows: number;
  originalSize: number;
  uploadSize: number;
};

export default function AdminImportPage() {
  const [secret, setSecret] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [status, setStatus] = useState<
    "idle" | "processing" | "uploading" | "done" | "error"
  >("idle");

  const [result, setResult] = useState<Result | null>(null);
  const [summary, setSummary] = useState<FileSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const busy =
    status === "processing" || status === "uploading";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!file || busy) return;

    setStatus("processing");
    setErrorMsg("");
    setResult(null);
    setSummary(null);

    try {
      const text = await file.text();

      const extracted = extractLatestLeaCsv(text);

      const filteredFile = new File(
        [extracted.csv],
        `lea-${extracted.fileDate}.csv`,
        { type: "text/csv;charset=utf-8" }
      );

      setSummary({
        fileDate: extracted.fileDate,
        totalRows: extracted.totalRows,
        selectedRows: extracted.selectedRows,
        originalSize: file.size,
        uploadSize: filteredFile.size,
      });

      if (filteredFile.size > 4_000_000) {
        throw new Error(
          "Net ir atrinktas CSV failas viršija 4 MB limitą."
        );
      }

      const formData = new FormData();
      formData.append("file", filteredFile);

      setStatus("uploading");

      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
        },
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error ?? "Nepavyko importuoti kainų."
        );
      }

      setResult(data);
      setStatus("done");
    } catch (err) {
      setStatus("error");

      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Nežinoma klaida"
      );
    }
  }

  function formatSize(bytes: number) {
    if (bytes >= 1_000_000) {
      return `${(bytes / 1_000_000).toFixed(2)} MB`;
    }

    return `${(bytes / 1_000).toFixed(1)} KB`;
  }

  return (
    <main className="mx-auto max-w-lg px-6 py-10">
      <h1 className="mb-2 text-2xl font-semibold">
        LEA kainų importas
      </h1>

      <p className="mb-6 text-sm text-neutral-500">
        Įkelk originalų LEA CSV failą. Sistema automatiškai
        atrinks naujausios datos kainas ir atnaujins
        esamų degalinių duomenis.
      </p>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">
            Admin slaptažodis
          </label>

          <input
            type="password"
            required
            disabled={busy}
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">
            Originalus LEA CSV failas
          </label>

          <input
            type="file"
            accept=".csv"
            required
            disabled={busy}
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setStatus("idle");
              setSummary(null);
              setResult(null);
              setErrorMsg("");
            }}
            className="text-sm"
          />

          {file && (
            <p className="text-xs text-neutral-500">
              Failo dydis: {formatSize(file.size)}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={busy || !file}
          className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {status === "processing"
            ? "Apdorojamas CSV failas..."
            : status === "uploading"
              ? "Importuojamos kainos..."
              : "Importuoti naujausias kainas"}
        </button>

        {status === "error" && (
          <p className="text-sm text-red-600">
            {errorMsg}
          </p>
        )}
      </form>

      {summary && (
        <div className="mt-6 rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-neutral-900">
          <p className="mb-2 font-medium">
            CSV apdorojimo rezultatai
          </p>

          <p>Naujausia data: {summary.fileDate}</p>

          <p>
            Visos duomenų eilutės: {summary.totalRows}
          </p>

          <p>
            Atrinktos kainų eilutės: {summary.selectedRows}
          </p>

          <p>
            Praleistos eilutės:{" "}
            {summary.totalRows - summary.selectedRows}
          </p>

          <p>
            Originalus failas:{" "}
            {formatSize(summary.originalSize)}
          </p>

          <p>
            Serveriui siunčiamas failas:{" "}
            {formatSize(summary.uploadSize)}
          </p>

          <p>
            Failas sumažintas:{" "}
            {(
              (1 -
                summary.uploadSize / summary.originalSize) *
              100
            ).toFixed(2)}
            %
          </p>
        </div>
      )}

      {status === "done" && result && (
        <div className="mt-6 rounded-md border border-green-200 bg-green-50 p-4 text-sm text-neutral-900">
          <p className="font-medium">
            Importas baigtas ({result.fileDate})
          </p>

          <p>
            Atnaujinta degalinių: {result.updated}
          </p>

          <p>
            Įrašyta arba atnaujinta kainų eilučių:{" "}
            {result.priceRows}
          </p>

          {result.newStationsCount > 0 && (
            <div className="mt-2">
              <p className="font-medium text-amber-700">
                Rasta {result.newStationsCount} neatpažintų
                degalinių. Jas reikės pridėti atskirai.
              </p>

              <ul className="mt-1 list-disc pl-5">
                {result.newStations.map((station) => (
                  <li key={station}>{station}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </main>
  );
}