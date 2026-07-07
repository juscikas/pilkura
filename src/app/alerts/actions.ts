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

type Candidate = {
  alert_id: string;
  user_id: string;
  match_mode: "cheapest" | "closest" | "best_match";
  fuel_type: string;
  target_price: number;
  station_id: string;
  company: string;
  address: string;
  municipality: string;
  price: number;
  distance_km: number;
};

const FUEL_LABELS: Record<string, string> = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

// Lygiai ta pati logika kaip notify-alerts.js pickWinner() — laikoma
// sinchronizuota rankiniu būdu su tuo scriptu, nes abu turi rinktis
// laimėtoją identiškai.
function pickWinner(candidates: Candidate[]): Candidate | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  const matchMode = candidates[0].match_mode;

  if (matchMode === "cheapest") {
    return [...candidates].sort(
      (a, b) => a.price - b.price || a.distance_km - b.distance_km
    )[0];
  }

  if (matchMode === "closest") {
    return [...candidates].sort(
      (a, b) => a.distance_km - b.distance_km || a.price - b.price
    )[0];
  }

  // best_match: normalizuotas (0..1) kainos + atstumo balas grupėje.
  const prices = candidates.map((c) => c.price);
  const distances = candidates.map((c) => c.distance_km);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const minDist = Math.min(...distances);
  const maxDist = Math.max(...distances);
  const norm = (v: number, min: number, max: number) =>
    max === min ? 0 : (v - min) / (max - min);

  let best: Candidate | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    const score =
      norm(c.price, minPrice, maxPrice) + norm(c.distance_km, minDist, maxDist);
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

function formatTelegramMessage(winner: Candidate) {
  const fuelLabel = FUEL_LABELS[winner.fuel_type] ?? winner.fuel_type;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${winner.company} ${winner.address}`
  )}`;
  return (
    `⛽ <b>${winner.company}</b> — ${winner.address}\n` +
    `${fuelLabel}: <b>${Number(winner.price).toFixed(3)} €/l</b>\n` +
    `Atstumas: ${winner.distance_km.toFixed(1)} km\n` +
    `${mapsUrl}`
  );
}

async function sendTelegramMessage(chatId: string, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN nenustatytas.");
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Telegram API klaida: ${JSON.stringify(data)}`);
  }
}

// Iškart po alerto sukūrimo patikrina, ar jau yra atitinkanti stotelė,
// ir jei taip — iškart siunčia Telegram pranešimą, nelaukiant kito
// valandinio notify-alerts.js paleidimo. Naudoja tą pačią get_alert_candidates
// RPC funkciją ir pickWinner logiką, kad rezultatas visada sutaptų su tuo,
// ką būtų parinkęs ir cron scriptas.
async function checkAndNotifyImmediately(alertId: string) {
  const supabase = await createClient();

  const { data: candidates, error } = await supabase.rpc(
    "get_alert_candidates",
    { p_alert_id: alertId }
  );
  if (error || !candidates || candidates.length === 0) return;

  const winner = pickWinner(candidates as Candidate[]);
  if (!winner) return;

  // Ar šiam alertui jau siųsta šiandien? (apsauga nuo dvigubo pranešimo,
  // jei forma kažkodėl būtų submitinta du kartus).
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const { data: alreadySent } = await supabase
    .from("notifications_log")
    .select("id")
    .eq("alert_id", alertId)
    .gte("sent_at", startOfToday.toISOString())
    .limit(1);
  if (alreadySent && alreadySent.length > 0) return;

  const { data: link } = await supabase
    .from("telegram_links")
    .select("chat_id")
    .eq("user_id", winner.user_id)
    .maybeSingle();
  const chatId = link?.chat_id;
  if (!chatId) return; // Telegram dar nesusietas — praleidžiam, cron pabandys vėliau.

  const message = formatTelegramMessage(winner);
  await sendTelegramMessage(chatId, message);

  await supabase.from("notifications_log").insert({
    alert_id: alertId,
    station_id: winner.station_id,
    price: winner.price,
  });
}

export async function createAlert(input: CreateAlertInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Neprisijungęs vartotojas negali kurti alertų.");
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
    throw new Error(`Nepavyko sukurti alerto: ${error.message}`);
  }

  revalidatePath("/alerts");

  // Klaidą čia tyliai ignoruojame (nenutraukiam alerto kūrimo sėkmės),
  // nes bet kuriuo atveju kitas valandinis notify-alerts.js paleidimas
  // vėliau pabandys dar kartą.
  try {
    await checkAndNotifyImmediately(inserted.id);
  } catch (err) {
    console.error("Nepavyko iškart patikrinti alerto:", err);
  }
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