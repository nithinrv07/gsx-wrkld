'use client';

// GitHub pull requests linked to a ticket (by its key in the PR title or
// branch). Shown only in live mode, where GitHub can reach the server.

import React from 'react';
import { ExternalLink, GitMerge, GitPullRequest, GitPullRequestClosed, GitPullRequestDraft } from 'lucide-react';
import type { TicketPullRequest } from '@/types/ticket';

const STATE: Record<TicketPullRequest['state'], { label: string; className: string; Icon: typeof GitPullRequest }> = {
  open: { label: 'Open', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: GitPullRequest },
  draft: { label: 'Draft', className: 'bg-slate-100 text-slate-600 border-slate-200', Icon: GitPullRequestDraft },
  merged: { label: 'Merged', className: 'bg-violet-50 text-violet-700 border-violet-200', Icon: GitMerge },
  closed: { label: 'Closed', className: 'bg-rose-50 text-rose-700 border-rose-200', Icon: GitPullRequestClosed },
};

interface Props {
  ticketKey: string;
  pullRequests: TicketPullRequest[];
  /** True while the ticket hasn't reached Pod Lead Approved yet. */
  awaitingApproval: boolean;
}

export function PullRequestLinks({ ticketKey, pullRequests, awaitingApproval }: Props) {
  return (
    <section aria-labelledby={`pr-${ticketKey}`} className="flex flex-col gap-2">
      <h3 id={`pr-${ticketKey}`} className="text-[13px] font-semibold text-slate-700">
        Pull requests
      </h3>
      {pullRequests.length === 0 ? (
        <p className="text-xs text-slate-500">
          None yet. Put <span className="font-mono font-semibold text-slate-700">{ticketKey}</span> in a pull request&apos;s
          title or branch name to link it here.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {pullRequests.map((pr) => {
            const s = STATE[pr.state];
            return (
              <li key={`${pr.repo}#${pr.number}`}>
                <a
                  href={pr.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 hover:border-[#5851d8]/40 hover:bg-slate-50"
                >
                  <s.Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{pr.title || `#${pr.number}`}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {pr.repo}#{pr.number}
                      {pr.author && ` · @${pr.author}`}
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${s.className}`}>{s.label}</span>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-[#5851d8]" aria-label="Opens on GitHub" />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {awaitingApproval && pullRequests.some((pr) => pr.state === 'merged') && (
        <p className="text-[11px] text-slate-500">Merged on GitHub. The Pod Lead approves it here to move it on.</p>
      )}
    </section>
  );
}
