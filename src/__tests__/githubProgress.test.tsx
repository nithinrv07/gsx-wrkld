// GitHub progress: reading a repo link, and the project page card.

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { parseRepo, percentClosed } from '../lib/github/repo';
import { GitHubProgressCard } from '../components/projects/GitHubProgressCard';
import type { Project } from '../types';

describe('parseRepo', () => {
  it('reads the usual ways of writing a repository', () => {
    const want = { owner: 'nithinrv07', name: 'gsx-wrkld' };
    for (const s of [
      'https://github.com/nithinrv07/gsx-wrkld',
      'https://github.com/nithinrv07/gsx-wrkld/',
      'https://github.com/nithinrv07/gsx-wrkld.git',
      'https://www.github.com/nithinrv07/gsx-wrkld/tree/main/src',
      'github.com/nithinrv07/gsx-wrkld',
      'git@github.com:nithinrv07/gsx-wrkld.git',
      'nithinrv07/gsx-wrkld',
      '  https://github.com/nithinrv07/gsx-wrkld  ',
    ]) {
      expect(parseRepo(s), s).toEqual(want);
    }
  });

  it('rejects links that are not a GitHub repository', () => {
    for (const s of ['', null, undefined, 'https://gitlab.com/a/b', 'https://github.com/only-owner', 'https://example.com', 'a/b/c', 'https://github.com/a/..']) {
      expect(parseRepo(s as string), String(s)).toBeNull();
    }
  });

  it('works out the percentage of closed issues', () => {
    expect(percentClosed({ issuesOpen: 0, issuesClosed: 0 })).toBe(0);
    expect(percentClosed({ issuesOpen: 1, issuesClosed: 3 })).toBe(75);
    expect(percentClosed({ issuesOpen: 2, issuesClosed: 1 })).toBe(33);
  });
});

const project = (repositoryUrl?: string) =>
  ({ slug: 'p', name: 'P', extraFields: repositoryUrl ? { repositoryUrl } : {} }) as unknown as Project;

const renderCard = (p: Project) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GitHubProgressCard project={p} />
    </QueryClientProvider>
  );

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('GitHub progress card', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('asks for a repository link when there is none', () => {
    renderCard(project());
    expect(screen.getByText(/No repository linked yet/)).toBeInTheDocument();
  });

  it('says when the link is not a GitHub repository', () => {
    renderCard(project('https://gitlab.com/a/b'));
    expect(screen.getByText(/isn't a GitHub repository/)).toBeInTheDocument();
  });

  it('shows closed issues as a percentage, with PRs and commits', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.endsWith('/repos/acme/app')) return json({ full_name: 'acme/app', html_url: 'https://github.com/acme/app' });
      if (url.includes('commits')) {
        return json([{ sha: 'abcdef1234', html_url: 'https://github.com/acme/app/commit/abcdef1', author: { login: 'dev' }, commit: { message: 'Fix login\n\nmore', author: { name: 'Dev', date: '2026-12-01T00:00:00Z' } } }]);
      }
      const q = decodeURIComponent(url);
      const n = q.includes('is:issue is:open') ? 1 : q.includes('is:issue is:closed') ? 3 : q.includes('is:pr is:open') ? 2 : 7;
      return json({ total_count: n });
    });
    vi.stubGlobal('fetch', fetchMock);
    renderCard(project('https://github.com/acme/app'));
    expect(await screen.findByText('75%')).toBeInTheDocument();
    expect(screen.getByText('3 of 4 issues closed')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Issues closed' })).toHaveAttribute('aria-valuenow', '75');
    expect(screen.getByText('Fix login')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(6);

    // Kept for 10 minutes: a second view doesn't ask GitHub again.
    renderCard(project('https://github.com/acme/app'));
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('explains a missing or private repository', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ message: 'Not Found' }, 404)));
    renderCard(project('https://github.com/acme/secret'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't find this repository/);
  });

  it('explains when GitHub limits requests', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ message: 'rate limit' }, 403)));
    renderCard(project('https://github.com/acme/app'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/hourly limit/);
  });
});
