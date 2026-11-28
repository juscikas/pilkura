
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
};