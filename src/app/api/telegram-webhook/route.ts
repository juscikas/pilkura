
import { NextResponse } from "next/server";
import { Client } from "pg";
import { timingSafeEqual } from "node:crypto";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isAuthorized(request: Request): boolean {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const received = request.headers.get(
    "x-telegram-bot-api-secret-token"
  );

  if (!secret || !received) {
    return false;
  }

  const expectedBuffer = Buffer.from(secret);
  const receivedBuffer = Buffer.from(received);

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return timingSafeEqual(
    expectedBuffer,
    receivedBuffer
  );
}

async function sendMessage(
  chatId: number,
  text: string
): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.ok) {
    throw new Error(
      `Telegram API error: ${response.status}`
    );
  }
}

async function handleStart(
  chatId: number,
  text: string
): Promise<void> {
  const token = text.trim().split(/\s+/)[1];

  if (!token) {
    await sendMessage(
      chatId,
      "Sveiki! Norėdami gauti pranešimus, " +
        "apsilankykite pilkura.lt ir paspauskite " +
        "\"Prijungti Telegram\"."
    );

    return;
  }

  if (!UUID_PATTERN.test(token)) {
    await sendMessage(
      chatId,
      "Neteisinga Telegram susiejimo nuoroda."
    );

    return;
  }

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  const client = new Client({ connectionString });

  let linked = false;

  try {
    await client.connect();

    const result = await client.query(
      `
      UPDATE public.telegram_links
      SET
        chat_id = $1,
        linked_at = now(),
        link_token = gen_random_uuid()
      WHERE link_token = $2::uuid
        AND chat_id IS NULL
      RETURNING user_id
      `,
      [chatId, token]
    );

    linked = result.rowCount === 1;
  } finally {
    await client.end();
  }

  if (!linked) {
    await sendMessage(
      chatId,
      "Susiejimo nuoroda neteisinga " +
        "arba jau panaudota."
    );

    return;
  }

  await sendMessage(
    chatId,
    "✅ Sėkmingai prijungta! " +
      "Nuo šiol čia gausite pranešimus " +
      "apie kuro kainų pokyčius."
  );
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { ok: false },
      { status: 401 }
    );
  }

  try {
    const update = await request.json();
    const message = update?.message;

    if (
      typeof message?.text !== "string" ||
      message?.chat?.type !== "private" ||
      !Number.isSafeInteger(message?.chat?.id) ||
      message.chat.id <= 0
    ) {
      return NextResponse.json({ ok: true });
    }

    const command = message.text
      .trim()
      .split(/\s+/)[0];

    if (command === "/start") {
      await handleStart(
        message.chat.id,
        message.text
      );
    }
  } catch (error) {
    console.error(
      "[telegram-webhook] Processing failed:",
      error
    );
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({
    status: "PILK Telegram webhook veikia.",
  });
}
