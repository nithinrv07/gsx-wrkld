'use client';

// "GitHub progress" on the project page: closed issues ÷ all issues in the
// project's public repository, plus pull requests and the latest commits.

import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleDot, ExternalLink, GitCommitHorizontal, GitMerge, GitPullRequest, RefreshCw } from 'lucide-react';
import type { Project } from '@/types';
import { fetchRepoProgress, parseRepo, percentClosed, RepoProgressError } from '@/lib/github/repo';

const ago = (iso: string) => {
  const t = Date.parse(iso);
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

function Shell({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section aria-labelledby="github-progress-title" className="rounded-2xl border border-slate-200/80 bg-surface p-5 shadow-2xs space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="github-progress-title" className="text-base font-bold text-slate-900">GitHub progress</h2>
          <p className="text-xs text-slate-500">Closed issues out of all issues in the project&apos;s repository.</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function GitHubProgressCard({ project }: { project: Project }) {
  const link = project.extraFields?.repositoryUrl;
  const ref = parseRepo(link);
  const queryClient = useQueryClient();
  const key = ['github-progress', ref ? `${ref.owner}/${ref.name}`.toLowerCase() : null];
  const q = useQuery({
    queryKey: key,
    queryFn: () => fetchRepoProgress(ref!),
    enabled: !!ref,
    staleTime: 10 * 60 * 1000,
    retry: (n, err) => !(err instanceof RepoProgressError && err.kind !== 'network') && n < 1,
  });

  if (!link) {
    return (
      <Shell>
        <p className="text-sm text-slate-500">
          No repository linked yet. Add its GitHub link in <span className="font-medium text-slate-700">Edit Project → More details → Repository link</span>,
          and its progress will show here.
        </p>
      </Shell>
    );
  }
  if (!ref) {
    return (
      <Shell>
        <p className="text-sm text-slate-500">
          The repository link isn&apos;t a GitHub repository. Use a link like <span className="font-mono">https://github.com/owner/repo</span>.
        </p>
      </Shell>
    );
  }

  const refresh = async () => {
    const fresh = await fetchRepoProgress(ref, { force: true }).catch((e: unknown) => e);
    if (fresh instanceof Error) queryClient.invalidateQueries({ queryKey: key });
    else queryClient.setQueryData(key, fresh);
  };

  const refreshButton = (
    <button
      type="button"
      onClick={refresh}
      disabled={q.isFetching}
      aria-label="Refresh from GitHub"
      title="Refresh from GitHub"
      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
    >
      <RefreshCw className={`h-4 w-4 ${q.isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
    </button>
  );

  if (q.isPending) {
    return (
      <Shell>
        <div className="space-y-3" aria-busy="true" aria-label="Loading from GitHub">
          <div className="h-4 w-48 rounded bg-slate-100 animate-pulse" />
          <div className="h-2.5 w-full rounded-full bg-slate-100 animate-pulse" />
          <div className="h-4 w-64 rounded bg-slate-100 animate-pulse" />
        </div>
      </Shell>
    );
  }
  if (q.isError) {
    return (
      <Shell action={refreshButton}>
        <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
          {q.error instanceof RepoProgressError ? q.error.message : "Couldn't load this repository from GitHub."}
        </p>
      </Shell>
    );
  }

  const p = q.data;
  const total = p.issuesOpen + p.issuesClosed;
  const pct = percentClosed(p);
  return (
    <Shell action={refreshButton}>
      <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
        {p.repo}
        <ExternalLink className="h-3.5 w-3.5" aria-label="Opens on GitHub" />
      </a>

      {total === 0 ? (
        <p className="text-sm text-slate-500">This repository has no issues yet. Create issues on GitHub for the work, and close them as it&apos;s done.</p>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold text-slate-900">{pct}%</span>
            <span className="text-xs text-slate-500">
              {p.issuesClosed} of {total} issues closed
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Issues closed"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
          >
            <div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          { label: 'Open issues', value: p.issuesOpen, Icon: CircleDot },
          { label: 'Open PRs', value: p.prsOpen, Icon: GitPullRequest },
          { label: 'Merged PRs', value: p.prsMerged, Icon: GitMerge },
        ].map(({ label, value, Icon }) => (
          <div key={label} className="rounded-xl bg-slate-50 px-2 py-2.5">
            <dt className="flex items-center justify-center gap-1 text-[11px] font-medium text-slate-500">
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </dt>
            <dd className="text-lg font-bold text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>

      {p.commits.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Latest commits</h3>
          <ul className="divide-y divide-slate-100">
            {p.commits.map((c) => (
              <li key={c.sha}>
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2 py-2 hover:bg-slate-50 rounded-lg px-1">
                  <GitCommitHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-slate-800">{c.message}</span>
                    <span className="block text-xs text-slate-500">
                      <span className="font-mono">{c.sha}</span>
                      {c.author && ` · ${c.author}`}
                      {c.date && ` · ${ago(c.date)}`}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-slate-400">Updated {ago(new Date(p.fetchedAt).toISOString())}. Refreshes every 10 minutes.</p>
    </Shell>
  );
}
