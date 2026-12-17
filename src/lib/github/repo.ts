// Project progress read from a public GitHub repository.
//
// A project's "Repository link" (More details) names its repo. Progress is
// closed issues ÷ all issues; pull requests and recent commits are shown too.
// Public repos need no key, so the browser asks GitHub directly (works in
// mock and live mode alike). Without a key GitHub allows 60 requests an hour
// per network, so results are kept for 10 minutes in this browser.

export interface RepoRef {
  owner: string;
  name: string;
}

export interface RepoCommit {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

export interface RepoProgress {
  repo: string; // owner/name as GitHub spells it
  url: string;
  issuesOpen: number;
  issuesClosed: number;
  prsOpen: number;
  prsMerged: number;
  commits: RepoCommit[];
  fetchedAt: number;
}

/** Thrown with a message that can be shown as is. */
export class RepoProgressError extends Error {
  constructor(message: string, public readonly kind: 'not_found' | 'rate_limited' | 'network' | 'other') {
    super(message);
    this.name = 'RepoProgressError';
  }
}

const NAME = /^[A-Za-z0-9_.-]{1,100}$/;

/**
 * "owner/name" from a GitHub link or short form, or null if it isn't one:
 * https://github.com/o/r, github.com/o/r.git, https://github.com/o/r/tree/main, o/r.
 */
export function parseRepo(input: string | undefined | null): RepoRef | null {
  let s = (input ?? '').trim();
  if (!s) return null;
  s = s.replace(/^git@github\.com:/i, 'https://github.com/');
  if (!/^[a-z]+:\/\//i.test(s) && /^(www\.)?github\.com\//i.test(s)) s = `https://${s}`;
  let parts: string[];
  if (/^[a-z]+:\/\//i.test(s)) {
    let u: URL;
    try {
      u = new URL(s);
    } catch {
      return null;
    }
    if (!/^(www\.)?github\.com$/i.test(u.hostname)) return null;
    parts = u.pathname.split('/').filter(Boolean);
  } else {
    parts = s.split('/').filter(Boolean);
    if (parts.length !== 2) return null;
  }
  if (parts.length < 2) return null;
  const owner = parts[0];
  const name = parts[1].replace(/\.git$/i, '');
  if (!NAME.test(owner) || !NAME.test(name) || name === '.' || name === '..') return null;
  return { owner, name };
}

export const percentClosed = (p: Pick<RepoProgress, 'issuesOpen' | 'issuesClosed'>) => {
  const total = p.issuesOpen + p.issuesClosed;
  return total === 0 ? 0 : Math.round((p.issuesClosed / total) * 100);
};

const API = 'https://api.github.com';
const CACHE_MS = 10 * 60 * 1000;
const cacheKey = (r: RepoRef) => `wrkld-gh:${r.owner.toLowerCase()}/${r.name.toLowerCase()}`;

function readCache(r: RepoRef): RepoProgress | null {
  try {
    const raw = localStorage.getItem(cacheKey(r));
    if (!raw) return null;
    const v = JSON.parse(raw) as RepoProgress;
    return Date.now() - v.fetchedAt < CACHE_MS ? v : null;
  } catch {
    return null;
  }
}

function writeCache(r: RepoRef, v: RepoProgress) {
  try {
    localStorage.setItem(cacheKey(r), JSON.stringify(v));
  } catch {
    /* storage full or private mode: just don't cache */
  }
}

async function gh<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { headers: { Accept: 'application/vnd.github+json' } });
  } catch {
    throw new RepoProgressError("Couldn't reach GitHub. Check your connection and try again.", 'network');
  }
  if (res.status === 404) {
    throw new RepoProgressError("GitHub couldn't find this repository. Check the link, and that the repository is public.", 'not_found');
  }
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const mins = reset ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60000)) : null;
    throw new RepoProgressError(
      `GitHub's hourly limit for this network was reached. ${mins ? `Try again in about ${mins} minute${mins === 1 ? '' : 's'}.` : 'Try again later.'}`,
      'rate_limited'
    );
  }
  if (res.status === 422) {
    throw new RepoProgressError("GitHub couldn't search this repository. Check the link.", 'not_found');
  }
  if (!res.ok) throw new RepoProgressError(`GitHub answered with an error (${res.status}). Try again later.`, 'other');
  return (await res.json()) as T;
}

const count = async (q: string) =>
  (await gh<{ total_count: number }>(`/search/issues?q=${encodeURIComponent(q)}&per_page=1`)).total_count;

/** Fetch (or reuse, for 10 minutes) a repo's issue, PR and commit numbers. */
export async function fetchRepoProgress(ref: RepoRef, { force = false } = {}): Promise<RepoProgress> {
  if (!force) {
    const cached = readCache(ref);
    if (cached) return cached;
  }
  // The repo first: gives the canonical name and a clear "not found".
  const info = await gh<{ full_name: string; html_url: string }>(`/repos/${ref.owner}/${ref.name}`);
  const repo = info.full_name;
  const [issuesOpen, issuesClosed, prsOpen, prsMerged, commits] = await Promise.all([
    count(`repo:${repo} is:issue is:open`),
    count(`repo:${repo} is:issue is:closed`),
    count(`repo:${repo} is:pr is:open`),
    count(`repo:${repo} is:pr is:merged`),
    gh<{ sha: string; html_url: string; commit: { message: string; author: { name: string; date: string } | null }; author: { login: string } | null }[]>(
      `/repos/${repo}/commits?per_page=5`
    ).catch((e: unknown) => {
      // An empty repository has no commits (GitHub answers 409); that's not an error for us.
      if (e instanceof RepoProgressError && e.kind === 'other') return [];
      throw e;
    }),
  ]);
  const value: RepoProgress = {
    repo,
    url: info.html_url,
    issuesOpen,
    issuesClosed,
    prsOpen,
    prsMerged,
    commits: commits.map((c) => ({
      sha: c.sha.slice(0, 7),
      message: c.commit.message.split('\n')[0].slice(0, 140),
      author: c.author?.login ?? c.commit.author?.name ?? '',
      date: c.commit.author?.date ?? '',
      url: c.html_url,
    })),
    fetchedAt: Date.now(),
  };
  writeCache(ref, value);
  return value;
}
