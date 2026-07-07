import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Naudojamas Server Components, Server Actions ir Route Handlers.
// Server Components negali RAŠYTI cookies, tik skaityti — todėl
// setAll gaubtas try/catch: klaida čia tikėtina ir nekenksminga,
// nes middleware.ts pasirūpina token atnaujinimu.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component iškvietė setAll — tai lūkestinas dalykas,
            // nes middleware.ts jau tvarko sesijos atnaujinimą.
          }
        },
      },
    }
  );
}
