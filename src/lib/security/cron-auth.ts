import { timingSafeEqual } from "node:crypto";

export function isValidCronAuthorization(
  authorization: string | null,
  secret: string | undefined
): boolean {
  if (!secret || secret.trim().length === 0) {
    return false;
  }

  if (!authorization) {
    return false;
  }

  const expected = Buffer.from("Bearer " + secret);
  const received = Buffer.from(authorization);

  if (expected.length !== received.length) {
    return false;
  }

  return timingSafeEqual(expected, received);
}

export function isCronAuthorized(
  request: Request
): boolean {
  return isValidCronAuthorization(
    request.headers.get("authorization"),
    process.env.CRON_SECRET
  );
}