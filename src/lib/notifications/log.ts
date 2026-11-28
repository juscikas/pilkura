
import "server-only";
import { Client } from "pg";

type NotificationLogInput = {
  alertId: string;
  userId: string;
  stationId: string;
  price: number | string;
};

export async function recordNotification(
  input: NotificationLogInput
): Promise<void> {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  const price = Number(input.price);

  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("Invalid notification price");
  }

  const client = new Client({ connectionString });

  try {
    await client.connect();

    const result = await client.query(
      `
      INSERT INTO public.notifications_log (
        alert_id,
        station_id,
        price
      )
      SELECT
        a.id,
        $3::uuid,
        $4::numeric
      FROM public.alerts a
      WHERE a.id = $1::uuid
        AND a.user_id = $2::uuid
      `,
      [
        input.alertId,
        input.userId,
        input.stationId,
        price,
      ]
    );

    if (result.rowCount !== 1) {
      throw new Error(
        "Notification could not be recorded: alert ownership mismatch"
      );
    }
  } finally {
    await client.end();
  }
}