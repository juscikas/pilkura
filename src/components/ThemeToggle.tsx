"use client";

import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    setTheme(current === "dark" ? "dark" : "light");
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("pilk-theme", next);
  }

  if (theme === null) {
    // Venkiam hidratacijos neatitikimo — kol neaišku kliento tema, nieko nerodom.
    return <div className="h-9 w-16" />;
  }

  return (
    <button
      onClick={toggle}
      type="button"
      aria-label="Perjungti šviesią/tamsią temą"
      className="relative flex h-9 w-16 items-center rounded-full border border-edge bg-surface px-1 transition-colors"
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full bg-route text-sm transition-transform ${
          theme === "dark" ? "translate-x-7" : "translate-x-0"
        }`}
      >
        {theme === "dark" ? "🌙" : "☀️"}
      </span>
    </button>
  );
}