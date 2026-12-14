// Tickets data source for Module 4. One environment setting chooses the source (doc 11.3),
// so switching needs no change inside components:
//   NEXT_PUBLIC_WRKLD_DATA_SOURCE=local (default) | live
// - local: tickets people create are kept in this browser only.
// - live:  the app's /api/projects/{slug}/tickets routes, backed by Supabase.

import { ApiError, type TicketsDataSource } from './ticketsSource';
import { TicketsLocalStore } from './ticketsLocalStore';
import { apiFetch, enc, HttpApiError, isLive } from './http';
import type { Ticket, TicketDependency, TicketSprintOption } from '@/types/ticket';

export { ApiError, type TicketsDataSource } from './ticketsSource';

/** Call the API and re-throw errors as the ticket module's ApiError (it handles 401/403/404). */
async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  try {
    return await apiFetch<T>(path, init);
  } catch (err) {
    if (err instanceof HttpApiError) throw new ApiError(err.status, err.message);
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
}

const base = (slug: string) => `/api/projects/${enc(slug)}`;

export const liveTicketsSource: TicketsDataSource = {
  kind: 'live',
  listProjectTickets: (slug) => call<Ticket[]>(`${base(slug)}/tickets`),
  listDependencies: (slug) => call<TicketDependency[]>(`${base(slug)}/dependencies`),
  listSprints: (slug) => call<TicketSprintOption[]>(`${base(slug ?? "")}/ticket-sprints`),
  createTicket: (slug, input) => call<Ticket>(`${base(slug)}/tickets`, { method: 'POST', body: input }),
  updateTicket: (slug, key, input) => call<Ticket>(`${base(slug)}/tickets/${enc(key)}`, { method: 'PATCH', body: input }),
  moveTicket: (slug, key, status) => call<Ticket>(`${base(slug)}/tickets/${enc(key)}/move`, { method: 'POST', body: { status } }),
  addDependency: (slug, dep) => call<TicketDependency>(`${base(slug)}/dependencies`, { method: 'POST', body: dep }),
  removeDependency: (slug, dep) => call<void>(`${base(slug)}/dependencies`, { method: 'DELETE', body: dep }),
};

export const localTicketsSource = new TicketsLocalStore({ storageKey: 'wrkld_local_tickets' });

const pick = (): TicketsDataSource => (isLive() ? liveTicketsSource : localTicketsSource);

/** Chooses the source on every call, so the mode can't get stuck at import time. */
export const ticketsApi: TicketsDataSource = {
  get kind() {
    return pick().kind;
  },
  listProjectTickets: (...a) => pick().listProjectTickets(...a),
  listDependencies: (...a) => pick().listDependencies(...a),
  listSprints: (...a) => pick().listSprints(...a),
  createTicket: (...a) => pick().createTicket(...a),
  updateTicket: (...a) => pick().updateTicket(...a),
  moveTicket: (...a) => pick().moveTicket(...a),
  addDependency: (...a) => pick().addDependency(...a),
  removeDependency: (...a) => pick().removeDependency(...a),
};
