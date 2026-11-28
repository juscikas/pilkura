
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickWinner } from "./recommend.ts";
import type { RecommendationCandidate } from "./types.ts";

function candidate(
  id: string,
  price: number | string,
  distance: number
): RecommendationCandidate {
  return {
    alert_id: "alert-1",
    user_id: "user-1",
    match_mode: "best_match",
    fuel_type: "diesel",
    target_price: 2.5,
    station_id: id,
    company: "Test Station",
    address: "Test Address",
    municipality: "Vilnius",
    price,
    distance_km: distance,
  };
}

test("returns null when no candidates exist", () => {
  assert.equal(pickWinner([]), null);
});

test("returns the only available candidate", () => {
  const station = candidate("A", 1.5, 3);

  assert.equal(pickWinner([station]), station);
});

test("cheapest selects the lowest price", () => {
  const stations = [
    candidate("A", 1.7, 2),
    candidate("B", 1.5, 8),
    candidate("C", 1.6, 4),
  ];

  assert.equal(
    pickWinner(stations, "cheapest")?.station_id,
    "B"
  );
});

test("cheapest prefers shorter distance when prices match", () => {
  const stations = [
    candidate("A", 1.5, 8),
    candidate("B", 1.5, 2),
  ];

  assert.equal(
    pickWinner(stations, "cheapest")?.station_id,
    "B"
  );
});

test("closest selects the shortest distance", () => {
  const stations = [
    candidate("A", 1.5, 8),
    candidate("B", 1.7, 2),
    candidate("C", 1.6, 4),
  ];

  assert.equal(
    pickWinner(stations, "closest")?.station_id,
    "B"
  );
});

test("closest prefers lower price when distances match", () => {
  const stations = [
    candidate("A", 1.7, 3),
    candidate("B", 1.5, 3),
  ];

  assert.equal(
    pickWinner(stations, "closest")?.station_id,
    "B"
  );
});

test("best_match selects a balanced candidate", () => {
  const stations = [
    candidate("A", 1.5, 10),
    candidate("B", 1.55, 3),
    candidate("C", 1.8, 1),
  ];

  assert.equal(
    pickWinner(stations, "best_match")?.station_id,
    "B"
  );
});

test("best_match handles identical prices", () => {
  const stations = [
    candidate("A", 1.5, 8),
    candidate("B", 1.5, 2),
  ];

  assert.equal(
    pickWinner(stations, "best_match")?.station_id,
    "B"
  );
});

test("best_match handles identical distances", () => {
  const stations = [
    candidate("A", 1.7, 3),
    candidate("B", 1.5, 3),
  ];

  assert.equal(
    pickWinner(stations, "best_match")?.station_id,
    "B"
  );
});

test("supports prices returned as strings", () => {
  const stations = [
    candidate("A", "1.700", 2),
    candidate("B", "1.500", 4),
  ];

  assert.equal(
    pickWinner(stations, "cheapest")?.station_id,
    "B"
  );
});

test("does not mutate the original candidate array", () => {
  const stations = [
    candidate("A", 1.7, 2),
    candidate("B", 1.5, 4),
  ];

  const original = [...stations];

  pickWinner(stations, "cheapest");

  assert.deepEqual(stations, original);
});