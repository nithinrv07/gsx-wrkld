// Pure helpers for the GitHub webhook: signature check and ticket-key matching.
// Kept apart from src/server/github.ts (server-only) so they can be unit-tested.

import { createHmac, timingSafeEqual } from 'node:crypto';

/** True only if the body was signed with our secret (X-Hub-Signature-256). */
export function verifySignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader?.startsWith('sha256=')) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')}`);
  const given = Buffer.from(signatureHeader);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Ticket keys named in some text, upper-cased and de-duplicated: "pho-12 and WRK-3" → ["PHO-12", "WRK-3"]. */
export function ticketKeysIn(...texts: (string | undefined | null)[]): string[] {
  const keys = new Set<string>();
  for (const text of texts) {
    for (const m of (text ?? '').matchAll(/(?<![A-Za-z0-9])([A-Za-z][A-Za-z0-9]{1,9})-(\d{1,6})(?![0-9])/g)) {
      keys.add(`${m[1].toUpperCase()}-${Number(m[2])}`);
    }
  }
  return [...keys];
}
