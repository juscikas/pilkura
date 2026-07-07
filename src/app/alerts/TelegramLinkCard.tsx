"use client";
import { useEffect, useState } from "react";
import { getTelegramLinkStatus, type TelegramLinkStatus } from "./actions";

const BOT_USERNAME = "pilKura_alerts_bot";

export default function TelegramLinkCard() {
  const [status, setStatus] = useState<TelegramLinkStatus | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    const s = await getTelegramLinkStatus();
    setStatus(s);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  if (loading || !status) {
    return (
      <div className="rounded-2xl border border-edge bg-surface p-4 text-sm text-ink-muted">
        Tikrinama Telegram būsena...
      </div>
    );
  }

  if (status.linked) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-edge bg-surface p-4 text-sm text-ink">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-good text-white">
          ✓
        </span>
        <span>Telegram prijungtas — pranešimus gausi čia.</span>
      </div>
    );
  }

  const connectUrl = `https://t.me/${BOT_USERNAME}?start=${status.linkToken}`;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-edge bg-surface p-4">
      <div>
        <p className="text-sm font-medium text-ink">
          Telegram dar neprijungtas
        </p>
        <p className="text-sm text-ink-muted">
          Be šito žingsnio pranešimai apie kainas negalės pasiekti tavęs.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <a
          href={connectUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-[#229ED9] px-4 py-2 text-sm font-medium text-white transition hover:brightness-110"
        >
          Prijungti Telegram
        </a>
        <button
          onClick={refresh}
          type="button"
          className="rounded-full border border-edge px-4 py-2 text-sm text-ink transition hover:bg-road"
        >
          Patikrinti dar kartą
        </button>
      </div>
    </div>
  );
}