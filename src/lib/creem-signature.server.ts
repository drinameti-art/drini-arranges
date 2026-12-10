import { createHmac, timingSafeEqual } from "node:crypto";

/** Creem signs the raw request body with HMAC-SHA256 (hex) in the creem-signature header. */
export function verifyCreemSignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  const value = header.trim();
  if (!/^[a-fA-F0-9]{64}$/.test(value)) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(value, "hex"));
}
