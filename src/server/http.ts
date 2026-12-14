import 'server-only';

import { connection } from 'next/server';
import { HttpError } from './db';
import { requireUser } from './auth';
import type { User } from '@/types/auth-pod';

/**
 * The API only answers when live mode is on. It has no sign-in or permission
 * checks yet (Stages 2-3), so it must stay off wherever live mode is off,
 * including production today.
 */
const apiEnabled = () => process.env.NEXT_PUBLIC_WRKLD_DATA_SOURCE === 'live';

/** What every API handler gets: the signed-in person. */
export interface RequestContext {
  user: User;
}

/**
 * Wrap a route handler: always run per request (never prerendered, which
 * cacheComponents would otherwise do for GET handlers that read no request
 * data), require a signed-in person (401 otherwise), and turn errors into
 * `{ message }` JSON with the right status.
 */
export async function handle(fn: (ctx: RequestContext) => Promise<unknown>, okStatus = 200): Promise<Response> {
  await connection();
  if (!apiEnabled()) {
    return Response.json({ message: 'Not found.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    const user = await requireUser();
    const body = await fn({ user });
    if (okStatus === 204) return new Response(null, { status: 204 });
    return Response.json(body, { status: okStatus, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof HttpError) {
      return Response.json({ message: err.message }, { status: err.status });
    }
    console.error(err);
    return Response.json({ message: 'Something went wrong on the server.' }, { status: 500 });
  }
}

/** Parse a JSON object body, or throw 400. */
export async function readJson<T extends object>(request: Request): Promise<Partial<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, 'The request body must be JSON.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'The request body must be a JSON object.');
  }
  return body as Partial<T>;
}

export const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
