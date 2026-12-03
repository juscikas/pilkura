const FUEL_MAP: Record<string, string> = {
  "Dyzelinas": "diesel",
  "95 benzinas": "petrol95",
  "SND": "lpg",
};

export type ParsedStation = {
  company: string;
  municipality: string;
  address: string;
  prices: Record<string, number>;
  date: string;
};

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(value);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function readCsv(text: string) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);

  const headerIdx = lines.findIndex((line) =>
    line.startsWith("Įmonė;")
  );

  if (headerIdx === -1) {
    throw new Error(
      "Nerasta antraštės eilutė – ar tikrai LEA failas?"
    );
  }

  const rows = lines
    .slice(headerIdx + 1)
    .filter((line) => line.trim() !== "");

  let latestDate = "";

  for (const line of rows) {
    const date = (line.split(";")[5] ?? "").trim();

    if (isValidDate(date) && date > latestDate) {
      latestDate = date;
    }
  }

  if (!latestDate) {
    throw new Error("Faile nerasta tinkamų datų.");
  }

  return {
    header: lines[headerIdx],
    rows,
    latestDate,
  };
}

function parseRow(line: string) {
  const [
    company,
    municipality,
    address,
    fuelType,
    priceStr,
    date,
  ] = line.split(";").map((value) => value.trim());

  if (!company || !address || !fuelType || !priceStr) {
    return null;
  }

  const fuelKey = FUEL_MAP[fuelType];

  if (!fuelKey) return null;

  const price = Number(priceStr.replace(",", "."));

  if (!Number.isFinite(price) || price <= 0) {
    return null;
  }

  return {
    company,
    municipality,
    address,
    fuelKey,
    price,
    date,
  };
}

export function extractLatestLeaCsv(text: string) {
  const { header, rows, latestDate } = readCsv(text);

  const selectedRows = rows.filter((line) => {
    const row = parseRow(line);

    return row !== null && row.date === latestDate;
  });

  if (selectedRows.length === 0) {
    throw new Error(
      "Naujausiai datai nerasta tinkamų kainų."
    );
  }

  return {
    csv: [header, ...selectedRows].join("\n"),
    fileDate: latestDate,
    totalRows: rows.length,
    selectedRows: selectedRows.length,
  };
}

export function parseLeaCsv(text: string): {
  stations: ParsedStation[];
  fileDate: string;
} {
  const { rows, latestDate } = readCsv(text);

  const stations = new Map<string, ParsedStation>();

  for (const line of rows) {
    const row = parseRow(line);

    if (!row || row.date !== latestDate) {
      continue;
    }

    const key = `${row.company}|${row.address}`;

    if (!stations.has(key)) {
      stations.set(key, {
        company: row.company,
        municipality: row.municipality,
        address: row.address,
        prices: {},
        date: latestDate,
      });
    }

    stations.get(key)!.prices[row.fuelKey] = row.price;
  }

  if (stations.size === 0) {
    throw new Error(
      "Naujausiai datai nerasta tinkamų degalinių kainų."
    );
  }

  return {
    stations: [...stations.values()],
    fileDate: latestDate,
  };
}