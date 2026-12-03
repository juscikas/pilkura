import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_USER_WEIGHTS,
  validateWeights,
  type UserWeights,
} from "./weights";

export async function getUserPreferences(): Promise<UserWeights> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Authentication required");
  }

  const { data, error } = await supabase
    .from("user_preferences")
    .select("price_weight, distance_weight, freshness_weight")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error("Failed to load user preferences");
  }

  if (!data) {
    return { ...DEFAULT_USER_WEIGHTS };
  }

  return {
    price: data.price_weight,
    distance: data.distance_weight,
    freshness: data.freshness_weight,
  };
}

export async function saveUserPreferences(
  weights: UserWeights
): Promise<void> {
  if (!validateWeights(weights)) {
    throw new Error("Invalid recommendation weights");
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Authentication required");
  }

  const { error } = await supabase
    .from("user_preferences")
    .upsert(
      {
        user_id: user.id,
        price_weight: weights.price,
        distance_weight: weights.distance,
        freshness_weight: weights.freshness,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

  if (error) {
    throw new Error("Failed to save user preferences");
  }
}