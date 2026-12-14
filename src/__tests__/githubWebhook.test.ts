// GitHub pull requests → tickets: matching keys and checking GitHub's signature.

import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ticketKeysIn, verifySignature } from '../lib/github/match';

describe('ticketKeysIn', () => {
  it('finds keys in a PR title and branch, any case, without duplicates', () => {
    expect(ticketKeysIn('PHO-12 Fix login', 'pho-12-login')).toEqual(['PHO-12']);
    expect(ticketKeysIn('WRK-3 and tel-104: shared fix', 'feature/wrk-3')).toEqual(['WRK-3', 'TEL-104']);
    expect(ticketKeysIn('Bump PHO-007')).toEqual(['PHO-7']);
  });

  it('ignores text that is not a ticket key', () => {
    expect(ticketKeysIn('Fix typo', 'main', undefined, null)).toEqual([]);
    expect(ticketKeysIn('utf-8 support')).toEqual(['UTF-8']); // looks like a key; the server only links keys that exist
    expect(ticketKeysIn('x-1')).toEqual([]); // one-letter prefix
    expect(ticketKeysIn('v2PHO-12')).toEqual(['V2PHO-12']); // a whole word is one key, never a piece of it
    expect(ticketKeysIn('1PHO-12')).toEqual([]); // starts with a digit
  });
});

describe('verifySignature', () => {
  const secret = 'test-secret';
  const body = JSON.stringify({ action: 'opened' });
  const sign = (b: string, s = secret) => `sha256=${createHmac('sha256', s).update(b).digest('hex')}`;

  it('accepts a body signed with the secret', () => {
    expect(verifySignature(body, sign(body), secret)).toBe(true);
  });

  it('rejects a missing, wrong or tampered signature', () => {
    expect(verifySignature(body, null, secret)).toBe(false);
    expect(verifySignature(body, 'sha1=abc', secret)).toBe(false);
    expect(verifySignature(body, sign(body, 'other'), secret)).toBe(false);
    expect(verifySignature(body + ' ', sign(body), secret)).toBe(false);
  });
});
