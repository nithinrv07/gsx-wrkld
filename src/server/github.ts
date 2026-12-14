import 'server-only';

// GitHub pull requests → Wrkld tickets.
//
// GitHub calls POST /api/github/webhook whenever a pull request changes. If
// the PR's title or branch names a ticket key ("PHO-12 Fix login", branch
// "pho-12-login"), the PR is linked to that ticket and shown on it.
//
// - PR opened (or marked ready for review): a ticket still in Backlog, Todo
//   or In Progress moves to "PR Open / Review".
// - PR merged: the ticket shows the PR as Merged. It does NOT move on: the
//   Pod Lead still approves it, keeping the board's sign-off steps.
// - Draft or closed PRs are linked but never move the ticket.

import type { TicketPullRequest, TicketStatus } from '@/types/ticket';
import { check, db } from './db';
import { ticketKeysIn } from '@/lib/github/match';

export { ticketKeysIn, verifySignature } from '@/lib/github/match';

/** Statuses a newly opened PR moves forward to "PR Open / Review". Later ones are left alone. */
const BEFORE_REVIEW: TicketStatus[] = ['backlog', 'todo', 'in_progress'];

interface PullRequestPayload {
  action?: string;
  repository?: { full_name?: string };
  pull_request?: {
    number?: number;
    title?: string;
    html_url?: string;
    draft?: boolean;
    state?: 'open' | 'closed';
    merged?: boolean;
    user?: { login?: string };
    head?: { ref?: string };
  };
}

const stateOf = (pr: NonNullable<PullRequestPayload['pull_request']>): TicketPullRequest['state'] =>
  pr.state === 'closed' ? (pr.merged ? 'merged' : 'closed') : pr.draft ? 'draft' : 'open';

export interface WebhookResult {
  linked: string[];
  moved: string[];
}

/** Link the PR to every ticket it names; move early tickets to review when it opens. */
export async function handlePullRequestEvent(payload: PullRequestPayload): Promise<WebhookResult> {
  const pr = payload.pull_request;
  const repo = payload.repository?.full_name;
  if (!pr || !repo || typeof pr.number !== 'number' || !pr.html_url) return { linked: [], moved: [] };

  const named = ticketKeysIn(pr.title, pr.head?.ref);
  if (named.length === 0) return { linked: [], moved: [] };

  // Only tickets that exist (a key-like word in a title isn't always a ticket).
  const existing = check(
    await db().from('tickets').select('key, status').in('key', named)
  ) as { key: string; status: TicketStatus }[];
  if (existing.length === 0) return { linked: [], moved: [] };

  const state = stateOf(pr);
  const now = new Date().toISOString();
  check(
    await db()
      .from('ticket_pull_requests')
      .upsert(
        existing.map((t) => ({
          ticket_key: t.key,
          repo,
          number: pr.number,
          title: String(pr.title ?? '').slice(0, 300),
          url: pr.html_url,
          author: pr.user?.login ?? '',
          state,
          updated_at: now,
        })),
        { onConflict: 'ticket_key,repo,number' }
      )
  );

  const opensReview = state === 'open' && ['opened', 'reopened', 'ready_for_review', 'edited'].includes(payload.action ?? '');
  const toMove = opensReview ? existing.filter((t) => BEFORE_REVIEW.includes(t.status)).map((t) => t.key) : [];
  if (toMove.length) {
    check(
      await db()
        .from('tickets')
        .update({ status: 'pr_open_review', updated_at: now })
        .in('key', toMove)
        .in('status', BEFORE_REVIEW) // never move a ticket someone moved further meanwhile
    );
  }
  return { linked: existing.map((t) => t.key), moved: toMove };
}

/** Pull requests for these tickets, newest first, grouped by ticket key. */
export async function pullRequestsFor(keys: string[]): Promise<Map<string, TicketPullRequest[]>> {
  const byTicket = new Map<string, TicketPullRequest[]>();
  if (keys.length === 0) return byTicket;
  const rows = check(
    await db().from('ticket_pull_requests').select('*').in('ticket_key', keys).order('updated_at', { ascending: false })
  ) as {
    ticket_key: string; repo: string; number: number; title: string; url: string; author: string;
    state: TicketPullRequest['state']; updated_at: string;
  }[];
  for (const r of rows) {
    const list = byTicket.get(r.ticket_key) ?? [];
    list.push({ repo: r.repo, number: r.number, title: r.title, url: r.url, author: r.author, state: r.state, updatedAt: r.updated_at });
    byTicket.set(r.ticket_key, list);
  }
  return byTicket;
}
