
import type {
  MatchMode,
  RecommendationCandidate,
  RecommendationWeights,
  RecommendationOptions,
  RecommendationResult,
} from "./types";

export const DEFAULT_WEIGHTS: Readonly<RecommendationWeights> =
  Object.freeze({
    price: 0.6,
    distance: 0.3,
    freshness: 0.1,
  });

export const DEFAULT_MAX_AGE_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

function normalize(
  value: number,
  min: number,
  max: number
): number {
  return max === min ? 0 : (value - min) / (max - min);
}

function resolveWeights(
  custom?: Partial<RecommendationWeights>
): RecommendationWeights {
  const weights = {
    ...DEFAULT_WEIGHTS,
    ...custom,
  };

  const values = Object.values(weights);

  if (values.some((v) => !Number.isFinite(v) || v < 0)) {
    throw new Error("Invalid recommendation weights");
  }

  const total = values.reduce((sum, value) => sum + value, 0);

  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("Recommendation weights must have a positive sum");
  }

  return {
    price: weights.price / total,
    distance: weights.distance / total,
    freshness: weights.freshness / total,
  };
}

function getAgeDays(
  candidate: RecommendationCandidate,
  now: Date
): number | null {
  if (candidate.reported_at === undefined) {
    return null;
  }

  const timestamp = new Date(candidate.reported_at).getTime();

  return (now.getTime() - timestamp) / DAY_MS;
}

function isValidCandidate(
  candidate: RecommendationCandidate,
  now: Date,
  maxAgeDays: number
): boolean {
  const price = Number(candidate.price);
  const distance = candidate.distance_km;

  if (!Number.isFinite(price) || price <= 0) {
    return false;
  }

  if (!Number.isFinite(distance) || distance < 0) {
    return false;
  }

  const age = getAgeDays(candidate, now);

  if (age === null) {
    return true;
  }

  return (
    Number.isFinite(age) &&
    age >= 0 &&
    age <= maxAgeDays
  );
}

export function rankCandidates<
  T extends RecommendationCandidate
>(
  candidates: readonly T[],
  matchMode?: MatchMode,
  options: RecommendationOptions = {}
): RecommendationResult<T>[] {
  const now = options.now ?? new Date();

  const maxAgeDays =
    options.maxAgeDays ?? DEFAULT_MAX_AGE_DAYS;

  if (!Number.isFinite(now.getTime())) {
    throw new Error("Invalid reference date");
  }

  if (!Number.isFinite(maxAgeDays) || maxAgeDays <= 0) {
    throw new Error("Invalid maximum price age");
  }

  const weights = resolveWeights(options.weights);

  const valid = candidates.filter((candidate) =>
    isValidCandidate(candidate, now, maxAgeDays)
  );

  if (valid.length === 0) {
    return [];
  }

  const mode = matchMode ?? valid[0].match_mode;

  const prices = valid.map((c) => Number(c.price));
  const distances = valid.map((c) => c.distance_km);

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  const minDistance = Math.min(...distances);
  const maxDistance = Math.max(...distances);

  const ranked: RecommendationResult<T>[] = valid.map(
    (candidate) => {
      const priceScore = normalize(
        Number(candidate.price),
        minPrice,
        maxPrice
      );

      const distanceScore = normalize(
        candidate.distance_km,
        minDistance,
        maxDistance
      );

      const age = getAgeDays(candidate, now);

      const freshnessScore =
        age === null ? 1 : age / maxAgeDays;

      let total: number;

      if (mode === "cheapest") {
        total = priceScore;
      } else if (mode === "closest") {
        total = distanceScore;
      } else {
        total =
          weights.price * priceScore +
          weights.distance * distanceScore +
          weights.freshness * freshnessScore;
      }

      return {
        candidate,
        mode,
        score: {
          price: priceScore,
          distance: distanceScore,
          freshness: freshnessScore,
          total,
        },
      };
    }
  );

  return ranked.sort((a, b) => {
    const scoreDifference = a.score.total - b.score.total;

    if (scoreDifference !== 0) {
      return scoreDifference;
    }

    if (mode === "cheapest") {
      const distanceDifference =
        a.candidate.distance_km - b.candidate.distance_km;

      if (distanceDifference !== 0) {
        return distanceDifference;
      }
    }

    const priceDifference =
      Number(a.candidate.price) - Number(b.candidate.price);

    if (priceDifference !== 0) {
      return priceDifference;
    }

    const distanceDifference =
      a.candidate.distance_km - b.candidate.distance_km;

    if (distanceDifference !== 0) {
      return distanceDifference;
    }

    const freshnessDifference =
      a.score.freshness - b.score.freshness;

    if (freshnessDifference !== 0) {
      return freshnessDifference;
    }

    const aId = a.candidate.station_id;
    const bId = b.candidate.station_id;

    return aId < bId ? -1 : aId > bId ? 1 : 0;
  });
}

export function recommend<
  T extends RecommendationCandidate
>(
  candidates: readonly T[],
  matchMode?: MatchMode,
  options?: RecommendationOptions
): RecommendationResult<T> | null {
  return rankCandidates(
    candidates,
    matchMode,
    options
  )[0] ?? null;
}

export function pickWinner<
  T extends RecommendationCandidate
>(
  candidates: readonly T[],
  matchMode?: MatchMode,
  options?: RecommendationOptions
): T | null {
  return recommend(
    candidates,
    matchMode,
    options
  )?.candidate ?? null;
}
