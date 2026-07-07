import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Magic link nuoroda vartotojo el. paštuose atrodo taip:
// http://localhost:3000/auth/callback?code=...&next=/alerts
// Šitas route iškeičia "code" į realią sesiją (cookie).
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/alerts";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Kodas neteisingas arba pasibaigęs galiojimas -> atgal į login su klaida.
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
