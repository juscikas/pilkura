import { redirect } from "next/navigation";

// Root "/" tiesiog nukreipia -> middleware.ts jau pasirūpina, kad
// neprisijungęs vartotojas patektų į /login, o prisijungęs -> /alerts.
export default function Home() {
  redirect("/alerts");
}
