
import type {
  MatchMode,
  RecommendationCandidate,
} from "./types";

function normalize(
  value: number,
  min: number,
  max: number
): number {
  return max === min ? 0 : (value - min) / (max - min);
}

export function pickWinner<T extends RecommendationCandidate>(
  candidates: readonly T[],
  matchMode?: MatchMode
): T | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  const mode = matchMode ?? candidates[0].match_mode;

  if (mode === "cheapest") {
    return [...candidates].sort(
      (a, b) =>
        Number(a.price) - Number(b.price) ||
        a.distance_km - b.distance_km
    )[0];
  }

  if (mode === "closest") {
    return [...candidates].sort(
      (a, b) =>
        a.distance_km - b.distance_km ||
        Number(a.price) - Number(b.price)
    )[0];
  }

  const prices = candidates.map((c) => Number(c.price));
  const distances = candidates.map((c) => c.distance_km);

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  const minDist = Math.min(...distances);
  const maxDist = Math.max(...distances);

  let best: T | null = null;
  let bestScore = Infinity;

  for (const candidate of candidates) {
    const priceScore = normalize(
      Number(candidate.price),
      minPrice,
      maxPrice
    );

    const distanceScore = normalize(
      candidate.distance_km,
      minDist,
      maxDist
    );

    const score = priceScore + distanceScore;

    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return best;
}