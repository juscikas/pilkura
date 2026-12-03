import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_USER_WEIGHTS,
  validateWeights,
  toRecommendationWeights,
} from "./weights.ts";

test("default weights are valid", () => {
  assert.equal(validateWeights(DEFAULT_USER_WEIGHTS), true);
});

test("accepts custom weights", () => {
  assert.equal(
    validateWeights({ price: 80, distance: 10, freshness: 10 }),
    true
  );
});

test("accepts full price priority", () => {
  assert.equal(
    validateWeights({ price: 100, distance: 0, freshness: 0 }),
    true
  );
});

test("accepts full distance priority", () => {
  assert.equal(
    validateWeights({ price: 0, distance: 100, freshness: 0 }),
    true
  );
});

test("rejects sum below 100", () => {
  assert.equal(
    validateWeights({ price: 50, distance: 30, freshness: 10 }),
    false
  );
});

test("rejects sum above 100", () => {
  assert.equal(
    validateWeights({ price: 80, distance: 30, freshness: 10 }),
    false
  );
});

test("rejects negative weights", () => {
  assert.equal(
    validateWeights({ price: -10, distance: 100, freshness: 10 }),
    false
  );
});

test("rejects weights above 100", () => {
  assert.equal(
    validateWeights({ price: 110, distance: 0, freshness: -10 }),
    false
  );
});

test("rejects fractional weights", () => {
  assert.equal(
    validateWeights({ price: 60.5, distance: 29.5, freshness: 10 }),
    false
  );
});

test("rejects non-finite weights", () => {
  assert.equal(
    validateWeights({ price: NaN, distance: 30, freshness: 10 }),
    false
  );
});

test("converts percentages to algorithm weights", () => {
  assert.deepEqual(
    toRecommendationWeights(DEFAULT_USER_WEIGHTS),
    { price: 0.6, distance: 0.3, freshness: 0.1 }
  );
});

test("rejects invalid weights during conversion", () => {
  assert.throws(() =>
    toRecommendationWeights({
      price: 10,
      distance: 10,
      freshness: 10,
    })
  );
});

test("different users receive independent algorithm weights", () => {
  const userA = toRecommendationWeights({
    price: 80,
    distance: 10,
    freshness: 10,
  });

  const userB = toRecommendationWeights({
    price: 20,
    distance: 70,
    freshness: 10,
  });

  assert.notDeepEqual(userA, userB);

  assert.deepEqual(DEFAULT_USER_WEIGHTS, {
    price: 60,
    distance: 30,
    freshness: 10,
  });
});