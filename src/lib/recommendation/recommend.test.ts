import { test } from "node:test";
import assert from "node:assert/strict";

import {
  pickWinner as enginePickWinner,
  recommend as engineRecommend,
  rankCandidates as engineRankCandidates,
} from "./recommend.ts";

import type {
  MatchMode,
  RecommendationCandidate,
  RecommendationOptions,
} from "./types.ts";

const NOW = new Date("2026-11-28T12:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;

function candidate(
  id: string,
  price: number | string,
  distance: number,
  ageDays = 1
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
    reported_at: new Date(
      NOW.getTime() - ageDays * DAY_MS
    ).toISOString(),
  };
}

function pickWinner(
  candidates: readonly RecommendationCandidate[],
  mode?: MatchMode,
  options: RecommendationOptions = {}
) {
  return enginePickWinner(candidates, mode, {
    now: NOW,
    ...options,
  });
}

function recommend(
  candidates: readonly RecommendationCandidate[],
  mode?: MatchMode,
  options: RecommendationOptions = {}
) {
  return engineRecommend(candidates, mode, {
    now: NOW,
    ...options,
  });
}

function rankCandidates(
  candidates: readonly RecommendationCandidate[],
  mode?: MatchMode,
  options: RecommendationOptions = {}
) {
  return engineRankCandidates(candidates, mode, {
    now: NOW,
    ...options,
  });
}

// ============================================
// ORIGINAL FUNCTIONALITY
// ============================================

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

  const original = stations.map((station) => ({
    ...station,
  }));

  pickWinner(stations, "cheapest");

  assert.deepEqual(stations, original);
});

// ============================================
// FRESHNESS VALIDATION
// ============================================

test("rejects outdated fuel prices", () => {
  const stations = [
    candidate("A", 1.2, 1, 10),
    candidate("B", 1.6, 5, 1),
  ];

  assert.equal(
    pickWinner(stations, "cheapest")?.station_id,
    "B"
  );
});

test("rejects future timestamps", () => {
  const station = candidate("A", 1.5, 2, -1);

  assert.equal(
    pickWinner([station], "best_match"),
    null
  );
});

test("rejects invalid timestamps", () => {
  const station = {
    ...candidate("A", 1.5, 2),
    reported_at: "invalid-date",
  };

  assert.equal(
    pickWinner([station], "best_match"),
    null
  );
});

test("accepts prices exactly seven days old", () => {
  const station = candidate("A", 1.5, 2, 7);

  assert.equal(
    pickWinner([station], "best_match"),
    station
  );
});

test("prefers fresher data when other criteria match", () => {
  const stations = [
    candidate("A", 1.5, 3, 5),
    candidate("B", 1.5, 3, 1),
  ];

  assert.equal(
    pickWinner(stations, "best_match")?.station_id,
    "B"
  );
});

test("supports custom maximum price age", () => {
  const station = candidate("A", 1.5, 2, 3);

  assert.equal(
    pickWinner([station], "best_match", {
      maxAgeDays: 2,
    }),
    null
  );
});

test("rejects missing timestamps", () => {
  const station = {
    ...candidate("A", 1.5, 2),
    reported_at: undefined,
  } as unknown as RecommendationCandidate;

  assert.equal(pickWinner([station]), null);
});

test("rejects null timestamps", () => {
  const station = {
    ...candidate("A", 1.5, 2),
    reported_at: null,
  } as unknown as RecommendationCandidate;

  assert.equal(pickWinner([station]), null);
});

test("rejects empty timestamps", () => {
  const station = {
    ...candidate("A", 1.5, 2),
    reported_at: "",
  };

  assert.equal(pickWinner([station]), null);
});

test("accepts Date objects returned by PostgreSQL", () => {
  const station = {
    ...candidate("A", 1.5, 2),
    reported_at: new Date(NOW.getTime() - DAY_MS),
  };

  assert.equal(pickWinner([station]), station);
});

test("accepts a timestamp equal to the reference time", () => {
  const station = candidate("A", 1.5, 2, 0);

  assert.equal(pickWinner([station]), station);
});

test("rejects prices older than seven days by one millisecond", () => {
  const station = {
    ...candidate("A", 1.5, 2),
    reported_at: new Date(
      NOW.getTime() - 7 * DAY_MS - 1
    ).toISOString(),
  };

  assert.equal(pickWinner([station]), null);
});

test("rejects missing timestamps in every recommendation mode", () => {
  const station = {
    ...candidate("A", 1.5, 2),
    reported_at: undefined,
  } as unknown as RecommendationCandidate;

  const modes: MatchMode[] = [
    "cheapest",
    "closest",
    "best_match",
  ];

  for (const mode of modes) {
    assert.equal(pickWinner([station], mode), null);
  }
});

// ============================================
// DATA VALIDATION
// ============================================

test("rejects zero and negative prices", () => {
  const stations = [
    candidate("A", 0, 1),
    candidate("B", -1, 1),
  ];

  assert.equal(pickWinner(stations), null);
});

test("rejects non-finite prices", () => {
  const stations = [
    candidate("A", NaN, 1),
    candidate("B", Infinity, 1),
    candidate("C", "invalid", 1),
  ];

  assert.equal(pickWinner(stations), null);
});

test("rejects invalid distances", () => {
  const stations = [
    candidate("A", 1.5, -1),
    candidate("B", 1.5, Infinity),
    candidate("C", 1.5, NaN),
  ];

  assert.equal(pickWinner(stations), null);
});

test("rejects invalid reference dates", () => {
  assert.throws(() =>
    pickWinner([candidate("A", 1.5, 2)], "best_match", {
      now: new Date("invalid-date"),
    })
  );
});

test("rejects invalid maximum price age", () => {
  for (const maxAgeDays of [0, -1, NaN, Infinity]) {
    assert.throws(() =>
      pickWinner([candidate("A", 1.5, 2)], "best_match", {
        maxAgeDays,
      })
    );
  }
});

// ============================================
// WEIGHTED RECOMMENDATION
// ============================================

test("custom weights can prioritize distance", () => {
  const stations = [
    candidate("A", 1.5, 10, 1),
    candidate("B", 1.8, 1, 1),
  ];

  assert.equal(
    pickWinner(stations, "best_match", {
      weights: {
        price: 0.1,
        distance: 0.9,
        freshness: 0,
      },
    })?.station_id,
    "B"
  );
});

test("custom weights can prioritize price", () => {
  const stations = [
    candidate("A", 1.5, 10, 1),
    candidate("B", 1.8, 1, 1),
  ];

  assert.equal(
    pickWinner(stations, "best_match", {
      weights: {
        price: 0.9,
        distance: 0.1,
        freshness: 0,
      },
    })?.station_id,
    "A"
  );
});

test("rejects invalid recommendation weights", () => {
  assert.throws(() =>
    pickWinner([candidate("A", 1.5, 2)], "best_match", {
      weights: {
        price: -1,
      },
    })
  );

  assert.throws(() =>
    pickWinner([candidate("A", 1.5, 2)], "best_match", {
      weights: {
        price: 0,
        distance: 0,
        freshness: 0,
      },
    })
  );
});

// ============================================
// RANKING AND EXPLAINABILITY
// ============================================

test("returns candidates ordered by recommendation score", () => {
  const stations = [
    candidate("A", 1.8, 8, 1),
    candidate("B", 1.5, 2, 1),
    candidate("C", 1.6, 4, 1),
  ];

  const ranked = rankCandidates(
    stations,
    "best_match"
  );

  assert.deepEqual(
    ranked.map((result) => result.candidate.station_id),
    ["B", "C", "A"]
  );
});

test("returns explainable recommendation scores", () => {
  const station = candidate("A", 1.5, 2, 3.5);

  const result = recommend(
    [station],
    "best_match"
  );

  assert.ok(result);
  assert.equal(result.score.price, 0);
  assert.equal(result.score.distance, 0);
  assert.equal(result.score.freshness, 0.5);

  assert.ok(
    Math.abs(result.score.total - 0.05) < 1e-10
  );
});

test("produces deterministic results when scores match", () => {
  const a = candidate("A", 1.5, 2, 1);
  const b = candidate("B", 1.5, 2, 1);

  assert.equal(
    pickWinner([a, b], "best_match")?.station_id,
    "A"
  );

  assert.equal(
    pickWinner([b, a], "best_match")?.station_id,
    "A"
  );
});