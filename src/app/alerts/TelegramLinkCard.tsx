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
      <div className="rounded-lg border border-neutral-200 p-4 text-sm text-neutral-500">
        Tikrinama Telegram būsena...
      </div>
    );
  }

  if (status.linked) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm">
        <span>✅</span>
        <span>Telegram prijungtas — pranešimus gausi čia.</span>
      </div>
    );
  }

  const connectUrl = `https://t.me/${BOT_USERNAME}?start=${status.linkToken}`;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4">
      <div>
        <p className="text-sm font-medium">Telegram dar neprijungtas</p>
        <p className="text-sm text-neutral-500">
          Be šito žingsnio pranešimai apie kainas negalės pasiekti tavęs.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <a
          href={connectUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md bg-[#229ED9] px-3 py-2 text-sm font-medium text-white"
        >
          Prijungti Telegram
        </a>
        <button
          onClick={refresh}
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
        >
          Patikrinti dar kartą
        </button>
      </div>
    </div>
  );
}
