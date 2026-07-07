import { createClient } from "@/lib/supabase/server";
import AlertForm from "./AlertForm";
import AlertsList, { type AlertRow } from "./AlertsList";
import TelegramLinkCard from "./TelegramLinkCard";
import { signOut } from "./actions";
import ThemeToggle from "@/components/ThemeToggle";

export default async function AlertsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Pastaba: middleware.ts jau nukreipia neprisijungusius į /login,
  // bet čia patikrinam dar kartą TypeScript naudai (user gali būti null tarp jų).
  if (!user) {
    return null;
  }
  const [{ data: alerts }, { data: brands }] = await Promise.all([
    supabase
      .from("alerts")
      .select(
        "id, fuel_type, target_price, match_mode, brand, max_radius_km, location_label, active"
      )
      .order("created_at", { ascending: false }),
    supabase.rpc("get_station_brands"),
  ]);
  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            Tavo alertai
          </h1>
          <p className="text-sm text-ink-muted">{user.email}</p>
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
      <div className="grid gap-8 md:grid-cols-2">
        <section className="flex flex-col gap-4">
          <TelegramLinkCard />
          <AlertsList alerts={(alerts as AlertRow[]) ?? []} />
        </section>
        <section>
          <AlertForm brands={brands ?? []} />
        </section>
      </div>
    </main>
  );
}