// Client side of the data switch.
//   NEXT_PUBLIC_WRKLD_DATA_SOURCE=live  -> data comes from the app's /api routes (Supabase)
//   anything else (default)             -> mock data saved in this browser
// Read at call time so tests can switch modes.

export const isLive = () => process.env.NEXT_PUBLIC_WRKLD_DATA_SOURCE === 'live';

/** An API error carrying the HTTP status and the server's message. */
export class HttpApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'HttpApiError';
  }
}

/** Call an /api route and return its JSON. Never cached. */
export async function apiFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? 'GET',
    headers: init.body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
    credentials: 'same-origin',
  });
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  if (!res.ok) throw new HttpApiError(res.status, body?.message ?? `The server returned ${res.status}.`);
  return body as T;
}

export const enc = encodeURIComponent;
