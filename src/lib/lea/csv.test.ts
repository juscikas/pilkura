import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractLatestLeaCsv,
  parseLeaCsv,
} from "./csv.ts";

const HEADER =
  "Įmonė;Savivaldybė;Adresas;Degalų rūšis;Kaina;Data";

function csv(...rows: string[]) {
  return [HEADER, ...rows].join("\n");
}

test("Selects latest date regardless of row order", () => {
  const result = extractLatestLeaCsv(
    csv(
      "Neste;Vilnius;A g. 1;95 benzinas;1,600;2026-12-02",
      "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-03",
      "Neste;Vilnius;A g. 1;95 benzinas;1,400;2026-12-01"
    )
  );

  assert.equal(result.fileDate, "2026-12-03");
  assert.equal(result.totalRows, 3);
  assert.equal(result.selectedRows, 1);
  assert.ok(result.csv.includes("1,570"));
  assert.ok(!result.csv.includes("1,400"));
});

test("Does not mix historical and latest prices", () => {
  const result = parseLeaCsv(
    csv(
      "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-03",
      "Neste;Vilnius;A g. 1;95 benzinas;1,400;2026-12-01"
    )
  );

  assert.equal(result.stations[0].prices.petrol95, 1.57);
});

test("Groups multiple fuel types into one station", () => {
  const result = parseLeaCsv(
    csv(
      "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-03",
      "Neste;Vilnius;A g. 1;Dyzelinas;1,990;2026-12-03",
      "Neste;Vilnius;A g. 1;SND;0,990;2026-12-03"
    )
  );

  assert.equal(result.stations.length, 1);

  assert.deepEqual(result.stations[0].prices, {
    petrol95: 1.57,
    diesel: 1.99,
    lpg: 0.99,
  });
});

test("Rejects empty, zero and negative prices", () => {
  const result = extractLatestLeaCsv(
    csv(
      "Neste;Vilnius;A g. 1;95 benzinas;;2026-12-03",
      "Neste;Vilnius;A g. 1;Dyzelinas;0;2026-12-03",
      "Neste;Vilnius;A g. 1;SND;-1;2026-12-03",
      "Neste;Vilnius;B g. 2;95 benzinas;1,570;2026-12-03"
    )
  );

  assert.equal(result.selectedRows, 1);
});

test("Ignores unsupported fuel types", () => {
  const result = extractLatestLeaCsv(
    csv(
      "Neste;Vilnius;A g. 1;98 benzinas;1,700;2026-12-03",
      "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-03"
    )
  );

  assert.equal(result.selectedRows, 1);
});

test("Rejects missing CSV header", () => {
  assert.throws(() => {
    parseLeaCsv("invalid csv");
  });
});

test("Rejects invalid calendar dates", () => {
  assert.throws(() => {
    parseLeaCsv(
      csv(
        "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-02-30"
      )
    );
  });
});

test("Rejects files without valid latest prices", () => {
  assert.throws(() => {
    parseLeaCsv(
      csv(
        "Neste;Vilnius;A g. 1;95 benzinas;0;2026-12-03"
      )
    );
  });
});

test("Supports UTF-8 BOM and Windows line endings", () => {
  const result = parseLeaCsv(
    "\uFEFF" +
      HEADER +
      "\r\n" +
      "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-03"
  );

  assert.equal(result.stations.length, 1);
  assert.equal(result.fileDate, "2026-12-03");
});

test("Does not fall back to outdated prices", () => {
  assert.throws(() => {
    extractLatestLeaCsv(
      csv(
        "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-02",
        "Neste;Vilnius;A g. 1;95 benzinas;;2026-12-03"
      )
    );
  });
});

test("Repeated station and fuel rows are grouped", () => {
  const result = parseLeaCsv(
    csv(
      "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-03",
      "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-03"
    )
  );

  assert.equal(result.stations.length, 1);
  assert.equal(
    Object.keys(result.stations[0].prices).length,
    1
  );
});

test("Filtered CSV can be parsed by server", () => {
  const extracted = extractLatestLeaCsv(
    csv(
      "Neste;Vilnius;A g. 1;95 benzinas;1,570;2026-12-03",
      "Neste;Vilnius;A g. 1;95 benzinas;1,400;2026-12-02"
    )
  );

  const parsed = parseLeaCsv(extracted.csv);

  assert.equal(parsed.fileDate, extracted.fileDate);
  assert.equal(parsed.stations[0].prices.petrol95, 1.57);
});