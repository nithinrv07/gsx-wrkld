import 'server-only';

// Server-only Supabase client using the service-role key. Never import this
// from client code: `server-only` makes the build fail if that happens.
// Row Level Security blocks the public key entirely, so this is the only way in.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Lazily created so `next build` works without database env vars. */
export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new HttpError(503, 'The database is not configured on this server.');
  }
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

/** An error with an HTTP status, turned into a JSON response by `handle()`. */
export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Throw on a Supabase error, mapping common Postgres codes to HTTP statuses. */
export function check<T>(result: { data: T; error: { code?: string; message: string } | null }): T {
  if (!result.error) return result.data;
  const { code, message } = result.error;
  if (code === '23505') throw new HttpError(409, 'That already exists.');
  if (code === '23503') throw new HttpError(422, 'It refers to something that does not exist.');
  if (code === '23514' || code === '22P02' || code === '22007') throw new HttpError(422, 'Some values are not valid.');
  if (code === 'PGRST116') throw new HttpError(404, 'Not found.');
  console.error('database error', code, message);
  throw new HttpError(500, 'The database request failed.');
}
