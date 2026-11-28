
export type MatchMode =
  | "cheapest"
  | "closest"
  | "best_match";

export type RecommendationCandidate = {
  alert_id: string;
  user_id: string;
  match_mode: MatchMode;
  fuel_type: string;
  target_price: number | string;
  station_id: string;
  company: string;
  address: string;
  municipality?: string;
  price: number | string;
  distance_km: number;
  reported_at?: string | Date;
};

export type RecommendationWeights = {
  price: number;
  distance: number;
  freshness: number;
};

export type RecommendationOptions = {
  weights?: Partial<RecommendationWeights>;
  maxAgeDays?: number;
  now?: Date;
};

export type RecommendationScore = {
  price: number;
  distance: number;
  freshness: number;
  total: number;
};

export type RecommendationResult<
  T extends RecommendationCandidate = RecommendationCandidate
> = {
  candidate: T;
  mode: MatchMode;
  score: RecommendationScore;
};
