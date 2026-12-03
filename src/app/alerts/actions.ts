
"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pickWinner } from "@/lib/recommendation/recommend";
import type { RecommendationCandidate as Candidate } from "@/lib/recommendation/types";
import { recordNotification } from "@/lib/notifications/log";
import { getUserPreferences } from "@/lib/preferences/server";
import { toRecommendationWeights } from "@/lib/preferences/weights";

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

const FUEL_LABELS: Record<string, string> = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatTelegramMessage(winner: Candidate) {
  const fuelLabel =
    FUEL_LABELS[winner.fuel_type] ?? winner.fuel_type;

  const mapsUrl =
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${winner.company} ${winner.address}`
    )}`;

  return (
    `⛽ <b>${escapeHtml(winner.company)}</b> — ${escapeHtml(winner.address)}\n` +
    `${escapeHtml(fuelLabel)}: <b>${Number(winner.price).toFixed(3)} €/l</b>\n` +
    `Atstumas: ${winner.distance_km.toFixed(1)} km\n` +
    mapsUrl
  );
}

async function sendTelegramMessage(
  chatId: string,
  text: string
) {
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN nenustatytas.");
  }

  const res = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    }
  );

  const data = await res.json();

  if (!res.ok || !data.ok) {
    throw new Error(`Telegram API klaida: ${res.status}`);
  }
}

async function checkAndNotifyImmediately(
  alertId: string,
  userId: string
) {
  const supabase = await createClient();

  const { data: candidates, error } = await supabase.rpc(
    "get_alert_candidates_v2",
    { p_alert_id: alertId }
  );

  if (error) {
    throw new Error(
      `Nepavyko gauti rekomendacijų: ${error.message}`
    );
  }

  if (!candidates || candidates.length === 0) {
    return;
  }

  const weights = await getUserPreferences();

  const winner = pickWinner(
    candidates as Candidate[],
    undefined,
    { weights: toRecommendationWeights(weights) }
  );

  if (!winner) {
    return;
  }

  if (
    winner.user_id !== userId ||
    winner.alert_id !== alertId
  ) {
    throw new Error("Rekomendacijos nuosavybės neatitikimas.");
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const {
    data: alreadySent,
    error: historyError,
  } = await supabase
    .from("notifications_log")
    .select("id")
    .eq("alert_id", alertId)
    .gte("sent_at", startOfToday.toISOString())
    .limit(1);

  if (historyError) {
    throw new Error(
      `Nepavyko patikrinti pranešimų istorijos: ${historyError.message}`
    );
  }

  if (alreadySent && alreadySent.length > 0) {
    return;
  }

  const {
    data: link,
    error: linkError,
  } = await supabase
    .from("telegram_links")
    .select("chat_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (linkError) {
    throw new Error(
      `Nepavyko patikrinti Telegram susiejimo: ${linkError.message}`
    );
  }

  const chatId = link?.chat_id;

  if (!chatId) {
    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL nenustatytas.");
  }

  const message = formatTelegramMessage(winner);

  await sendTelegramMessage(String(chatId), message);

  await recordNotification({
    alertId,
    userId,
    stationId: winner.station_id,
    price: winner.price,
  });
}

export async function createAlert(input: CreateAlertInput) {
  if (
    !Number.isFinite(input.lat) ||
    !Number.isFinite(input.lng) ||
    input.lat < -90 ||
    input.lat > 90 ||
    input.lng < -180 ||
    input.lng > 180
  ) {
    throw new Error("Neteisingos buvimo vietos koordinatės.");
  }
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error(
      "Neprisijungęs vartotojas negali kurti alertų."
    );
  }

  const { data: inserted, error } = await supabase
    .from("alerts")
    .insert({
      user_id: user.id,
      fuel_type: input.fuel_type,
      target_price: input.target_price,
      match_mode: input.match_mode,
      brand: input.brand,
      max_radius_km: input.max_radius_km,
      location: `SRID=4326;POINT(${input.lng} ${input.lat})`,
      location_label: input.location_label,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(
      `Nepavyko sukurti alerto: ${error.message}`
    );
  }

  revalidatePath("/alerts");

  try {
    await checkAndNotifyImmediately(
      inserted.id,
      user.id
    );
  } catch (err) {
    console.error(
      "Nepavyko iškart patikrinti alerto:",
      err
    );
  }
}

export async function deleteAlert(alertId: string) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Neprisijungęs vartotojas.");
  }

  const { error } = await supabase
    .from("alerts")
    .delete()
    .eq("id", alertId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(
      `Nepavyko ištrinti alerto: ${error.message}`
    );
  }

  revalidatePath("/alerts");
}

export async function toggleAlertActive(
  alertId: string,
  active: boolean
) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Neprisijungęs vartotojas.");
  }

  const { error } = await supabase
    .from("alerts")
    .update({ active })
    .eq("id", alertId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(
      `Nepavyko atnaujinti alerto: ${error.message}`
    );
  }

  revalidatePath("/alerts");
}

export async function signOut() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect("/login");
}

// TELEGRAM LINKING

export type TelegramLinkStatus = {
  linked: boolean;
  linkToken: string;
};

export async function getTelegramLinkStatus():
  Promise<TelegramLinkStatus> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Neprisijungęs vartotojas.");
  }

  const {
    data: existing,
    error: existingError,
  } = await supabase
    .from("telegram_links")
    .select("link_token, chat_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingError) {
    throw new Error(
      `Nepavyko patikrinti Telegram susiejimo: ${existingError.message}`
    );
  }

  if (existing) {
    return {
      linked: existing.chat_id !== null,
      linkToken: existing.link_token,
    };
  }

  const { data: created, error } = await supabase
    .from("telegram_links")
    .insert({ user_id: user.id })
    .select("link_token")
    .single();

  if (error) {
    throw new Error(
      `Nepavyko sukurti Telegram susiejimo: ${error.message}`
    );
  }

  return {
    linked: false,
    linkToken: created.link_token,
  };
}
