import PreferencesForm from "./PreferencesForm";
import { getUserPreferences } from "@/lib/preferences/server";
import { toRecommendationWeights } from "@/lib/preferences/weights";
import { createClient } from "@/lib/supabase/server";
import { recommend } from "@/lib/recommendation/recommend";
import type { RecommendationCandidate } from "@/lib/recommendation/types";
import AlertForm from "./AlertForm";
import AlertsList, {
  type AlertRow,
  type AlertRecommendation,
} from "./AlertsList";
import TelegramLinkCard from "./TelegramLinkCard";
import { signOut } from "./actions";
import ThemeToggle from "@/components/ThemeToggle";
import { redirect } from "next/navigation";

export default async function AlertsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const [
    { data: alerts, error: alertsError },
    { data: brands },
  ] = await Promise.all([
    supabase
      .from("alerts")
      .select(
        "id, fuel_type, target_price, match_mode, brand, max_radius_km, location_label, active"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.rpc("get_station_brands"),
  ]);

  const weights = await getUserPreferences();
  const alertRows = (alerts ?? []) as AlertRow[];

  const recommendations = await Promise.all(
    alertRows.map(async (alert): Promise<AlertRecommendation> => {
      if (!alert.active) {
        return {
          status: "paused",
        };
      }

      try {
        const { data, error } = await supabase.rpc(
          "get_alert_candidates_v2",
          {
            p_alert_id: alert.id,
          }
        );

        if (error) {
          return {
            status: "error",
          };
        }

        const candidates = (data ?? []) as RecommendationCandidate[];

        const ownedCandidates = candidates.filter(
          (candidate) =>
            candidate.user_id === user.id &&
            candidate.alert_id === alert.id
        );

        const result = recommend(
          ownedCandidates,
          alert.match_mode,
          { weights: toRecommendationWeights(weights) }
        );

        if (!result) {
          return {
            status: "empty",
          };
        }

        const winner = result.candidate;

        return {
          status: "found",
          company: winner.company,
          address: winner.address,
          price: Number(winner.price),
          distanceKm: winner.distance_km,
          reportedAt: new Date(winner.reported_at).toISOString(),
          score: result.score,
          weights,
        };
      } catch {
        return {
          status: "error",
        };
      }
    })
  );

  const enrichedAlerts = alertRows.map((alert, index) => ({
    ...alert,
    recommendation: recommendations[index],
  }));

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            Tavo alertai
          </h1>

          <p className="text-sm text-ink-muted">
            {user.email}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <ThemeToggle />

          <form action={signOut}>
            <button className="text-sm text-ink-muted underline">
              Atsijungti
            </button>
          </form>
        </div>
      </div>

      <PreferencesForm initialWeights={weights} />

      <div className="grid gap-8 md:grid-cols-2">
        <section className="flex flex-col gap-4">
          <TelegramLinkCard />

          {alertsError ? (
            <p className="text-sm text-red-500">
              Nepavyko įkelti alertų. Pabandyk atnaujinti puslapį.
            </p>
          ) : (
            <AlertsList alerts={enrichedAlerts} />
          )}
        </section>

        <section>
          <AlertForm brands={brands ?? []} />
        </section>
      </div>
    </main>
  );
}
