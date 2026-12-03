export type UserWeights = {
  price: number;
  distance: number;
  freshness: number;
};

export const DEFAULT_USER_WEIGHTS: UserWeights = {
  price: 60,
  distance: 30,
  freshness: 10,
};

export function validateWeights(weights: UserWeights): boolean {
  const values = [
    weights.price,
    weights.distance,
    weights.freshness,
  ];

  return (
    values.every(
      (value) =>
        Number.isInteger(value) &&
        value >= 0 &&
        value <= 100
    ) &&
    values.reduce((sum, value) => sum + value, 0) === 100
  );
}

export function toRecommendationWeights(weights: UserWeights) {
  if (!validateWeights(weights)) {
    throw new Error("Invalid recommendation weights");
  }

  return {
    price: weights.price / 100,
    distance: weights.distance / 100,
    freshness: weights.freshness / 100,
  };
}