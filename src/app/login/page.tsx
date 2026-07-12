"use client";
import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Status = "idle" | "sending" | "sent" | "error";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setErrorMsg("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/alerts`,
      },
    });
    if (error) {
      setStatus("error");
      setErrorMsg(error.message);
      return;
    }
    setStatus("sent");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <Link
        href="/"
        className="mb-2 inline-block font-display text-3xl font-bold text-ink"
      >
        pil<span className="text-route">Kura</span>
      </Link>
      <p className="mb-8 text-sm text-ink-muted">
        Gauk pranešimą, kai kuras netoliese atpinga.
      </p>
      {status === "sent" ? (
        <div className="rounded-2xl border border-edge bg-surface p-4 text-sm text-ink">
          Nuoroda išsiųsta į <strong>{email}</strong>. Patikrink pašto dėžutę
          (ir Spam aplanką) ir paspausk nuorodą, kad prisijungtum.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="email" className="text-sm font-medium text-ink">
            El. paštas
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vardas@paštas.lt"
            className="rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-route"
          />
          <button
            type="submit"
            disabled={status === "sending"}
            className="rounded-full bg-route px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {status === "sending" ? "Siunčiama..." : "Siųsti nuorodą"}
          </button>
          {status === "error" && (
            <p className="text-sm text-red-500">{errorMsg}</p>
          )}
        </form>
      )}
    </main>
  );
}