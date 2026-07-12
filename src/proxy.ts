import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
// Server Components negali patys atsinaujinti auth token'o, tai šis
// middleware paleidžiamas KIEKVIENAM request'ui ir pasirūpina, kad
// sesija liktų gyva (atnaujina cookie prieš pasiekiant puslapį).
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );
  // SVARBU: tarp createServerClient ir šito kvietimo NIEKO nedėti —
  // bet koks logic tarp jų gali sukelti atsitiktinį atsijungimą.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Pagrindinis puslapis (pigiausios degalinės) ir kiti viešas turinys
  // NEREIKALAUJA prisijungimo. /alerts ir /admin apsaugoti — /alerts,
  // nes ten vartotojo asmeniniai duomenys, /admin, kad bent jau reikėtų
  // prisijungti (papildomas apsaugos sluoksnis prieš ADMIN_SECRET, kad
  // pati forma nebūtų pasiekiama visiškai anonimiškai).
  const isProtectedRoute =
    request.nextUrl.pathname.startsWith("/alerts") ||
    request.nextUrl.pathname.startsWith("/admin");

  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};