import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";

export const alt = "pilKura — kuro kainų alertai";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Atnaujina generuotą paveikslėlį kas valandą — pakanka, nes kainos
// realiai keičiasi tik kartą per dieną (LEA importas), bet apsaugo
// nuo per daug dažno DB užklausų kiekio dėl kiekvieno dalinimosi.
export const revalidate = 3600;

const FUEL_LABELS: Record<string, string> = {
  diesel: "Dyzelinas",
  petrol95: "Benzinas 95",
  lpg: "Dujos (LPG)",
};

const FUEL_ORDER = ["diesel", "petrol95", "lpg"];

export default async function OpengraphImage() {
  let chips: { fuel_type: string; price: number }[] = [];

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );
    const { data } = await supabase.rpc("get_cheapest_stations", {
      p_limit: 1,
    });
    const byFuel = new Map(
      (data ?? []).map((r: { fuel_type: string; price: number }) => [
        r.fuel_type,
        r.price,
      ])
    );
    chips = FUEL_ORDER.filter((f) => byFuel.has(f)).map((f) => ({
      fuel_type: f,
      price: byFuel.get(f) as number,
    }));
  } catch {
    // Jei DB laikinai nepasiekiama — paveikslėlis vis tiek sugeneruojamas,
    // tiesiog be kainų blokelio (geriau nei visai sulūžęs OG image).
    chips = [];
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          background: "#FAFAFA",
          padding: "0 80px",
        }}
      >
        <svg width="220" height="326" viewBox="0 0 220 326" fill="none">
          <path
            d="M 110,0 C 110,0 220,146 220,220 C 220,278.4 170.4,326 110,326 C 49.6,326 0,278.4 0,220 C 0,146 110,0 110,0 Z"
            fill="#4C6B8A"
          />
        </svg>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginLeft: 60,
          }}
        >
          <div style={{ fontSize: 88, fontWeight: 700, color: "#111113" }}>
            pilKura
          </div>
          <div style={{ fontSize: 30, color: "#6E6E73", marginTop: 8 }}>
            Pigiausias kuras Lietuvoje. Dabar.
          </div>
          {chips.length > 0 && (
            <div style={{ display: "flex", gap: 16, marginTop: 40 }}>
              {chips.map((c) => (
                <div
                  key={c.fuel_type}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    padding: "14px 24px",
                    borderRadius: 26,
                    border: "2px solid #E5E5EA",
                    background: "#FFFFFF",
                  }}
                >
                  <div style={{ fontSize: 16, color: "#8E8E93" }}>
                    {FUEL_LABELS[c.fuel_type]}
                  </div>
                  <div
                    style={{ fontSize: 26, fontWeight: 600, color: "#3D5470" }}
                  >
                    {Number(c.price).toFixed(3)} €
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ fontSize: 20, color: "#8E8E93", marginTop: 30 }}>
            pilkura.lt — kuro kainų alertai
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}