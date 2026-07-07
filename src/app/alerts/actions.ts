"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type CreateAlertInput = {
  fuel_type: "diesel" | "petrol95" | "lpg";
  target_price: number;
  match_mode: "cheapest" | "closest" | "best_match";
  brand: string | null;
  max_radius_km: number;
  lat: number;
  lng: number;
  location_label: string;
};

export async function createAlert(input: CreateAlertInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Neprisijungęs vartotojas negali kurti alertų.");
  }

  const { error } = await supabase.from("alerts").insert({
    user_id: user.id,
    fuel_type: input.fuel_type,
    target_price: input.target_price,
    match_mode: input.match_mode,
    brand: input.brand,
    max_radius_km: input.max_radius_km,
    location: `SRID=4326;POINT(${input.lng} ${input.lat})`,
    location_label: input.location_label,
  });

  if (error) {
    throw new Error(`Nepavyko sukurti alerto: ${error.message}`);
  }

  revalidatePath("/alerts");
}

export async function deleteAlert(alertId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("alerts").delete().eq("id", alertId);

  if (error) {
    throw new Error(`Nepavyko ištrinti alerto: ${error.message}`);
  }

  revalidatePath("/alerts");
}

export async function toggleAlertActive(alertId: string, active: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("alerts")
    .update({ active })
    .eq("id", alertId);

  if (error) {
    throw new Error(`Nepavyko atnaujinti alerto: ${error.message}`);
  }

  revalidatePath("/alerts");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ------------------------------------------------------------
// TELEGRAM LINKING
// ------------------------------------------------------------

export type TelegramLinkStatus = {
  linked: boolean;
  linkToken: string;
};

// Grąžina vartotojo telegram_links eilutę — sukuria ją, jei dar neegzistuoja
// (link_token sugeneruojamas automatiškai per DB default gen_random_uuid()).
export async function getTelegramLinkStatus(): Promise<TelegramLinkStatus> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Neprisijungęs vartotojas.");
  }

  const { data: existing } = await supabase
    .from("telegram_links")
    .select("link_token, chat_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing) {
    return { linked: existing.chat_id !== null, linkToken: existing.link_token };
  }

  const { data: created, error } = await supabase
    .from("telegram_links")
    .insert({ user_id: user.id })
    .select("link_token")
    .single();

  if (error) {
    throw new Error(`Nepavyko sukurti Telegram susiejimo: ${error.message}`);
  }

  return { linked: false, linkToken: created.link_token };
}
