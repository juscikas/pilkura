import { createBrowserClient } from "@supabase/ssr";

// Naudojamas Client Components (naršyklėje veikiančiame kode),
// pvz. login formoje prieš gaunant sesiją.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
}
