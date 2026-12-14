/**
 * Dashboard data access. Calculations run on project records + tickets from
 * loadDashboardData(): this browser's saved data in mock mode, Supabase in live mode.
 * Components only depend on the return types.
 *
 * Dev helpers (mock mode only) — append to the URL to preview states:
 *   ?mock=error          every dashboard request fails
 *   ?mock=error:alerts   only the blocker alerts request fails
 *   ?mock=empty          the user has no projects, tickets or blockers
 *   ?mock=slow           3s latency to inspect loading skeletons
 */
import { DashboardSummary, ProjectAnalytics, ProjectSummary, Ticket, Viewer } from '@/types/dashboard';
import { loadDashboardData, type DashboardProjectRecord } from './source';
import { projectStatusCounts } from './build';
import { isLive } from '@/services/api/http';
import { can } from './permissions';
import { matchProjectSlug } from '@/features/tickets/lib/ticketAdapter';

export { matchProjectSlug };

export class ApiError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
    this.name = 'ApiError';
  }
}

type Resource = 'summary' | 'tickets' | 'alerts' | 'analytics';

function mockMode(): string {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('mock') ?? '';
}

async function simulate(resource: Resource) {
  if (isLive()) return { empty: false };
  const mode = mockMode();
  await new Promise((r) => setTimeout(r, mode === 'slow' ? 3000 : 450 + Math.random() * 300));
  if (mode === 'error' || mode === `error:${resource}`) {
    throw new ApiError(`Could not load ${resource}. The server did not respond.`, 503);
  }
  return { empty: mode === 'empty' };
}

const visibleProjects = (viewer: Viewer, projects: DashboardProjectRecord[]) =>
  projects.filter((p) => can(viewer.role, 'projects:view-all') || p.memberIds.includes(viewer.id));

const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0);

const isOpen = (t: Ticket) => t.status !== 'done';
const isMine = (viewer: Viewer) => (t: Ticket) => t.assignee?.id === viewer.id;
const byNewest = (a: Ticket, b: Ticket) => b.updatedAt.localeCompare(a.updatedAt);

export async function fetchDashboardSummary(viewer: Viewer): Promise<DashboardSummary> {
  const { empty } = await simulate('summary');
  const data = await loadDashboardData();
  const allTickets = data.tickets;
  const projects = empty ? [] : visibleProjects(viewer, data.projects);
  const mine = empty ? [] : allTickets.filter(isMine(viewer));
  const inScope = (t: Ticket) => !empty && projects.some((p) => matchProjectSlug(p.slug, t.projectSlug));
  // The pods this viewer leads, as "<project>/<pod>".
  const ledPods = new Set(
    projects.flatMap((p) => p.pods.filter((pod) => pod.lead?.id === viewer.id).map((pod) => `${p.slug}/${pod.pod}`))
  );
  const ledPod = (t: Ticket) =>
    projects.some((p) => matchProjectSlug(p.slug, t.projectSlug) && ledPods.has(`${p.slug}/${t.pod}`));

  const summaries: ProjectSummary[] = projects.map((p) => ({
    slug: p.slug,
    name: p.name,
    status: p.status,
    progress: p.progress,
    lead: p.lead,
    myTicketCount: mine.filter((t) => matchProjectSlug(t.projectSlug, p.slug) && isOpen(t)).length,
    podCodes: p.pods.map((pod) => pod.pod),
  }));

  return {
    overallProgress: average(projects.map((p) => p.progress)),
    stats: {
      projects: summaries.length,
      assignedTickets: mine.filter(isOpen).length,
      openBlockers: allTickets.filter((t) => inScope(t) && t.type === 'blocker' && isOpen(t)).length,
      // Pod Leads see the review queue of the pods they lead; Project Leads and above see all pods.
      awaitingReview: can(viewer.role, 'tickets:view-review-queue')
        ? allTickets.filter(
            (t) =>
              inScope(t) &&
              t.status === 'pr-review' &&
              (viewer.role !== 'Pod Lead' || ledPod(t))
          ).length
        : undefined,
    },
    projects: summaries,
  };
}

export async function fetchMyTickets(viewer: Viewer): Promise<Ticket[]> {
  const { empty } = await simulate('tickets');
  if (empty) return [];
  return (await loadDashboardData()).tickets.filter(isMine(viewer)).sort(byNewest);
}

/** Open, manually created Blocker Flag tickets. No automatic escalation (out of MVP scope). */
export async function fetchOpenBlockers(viewer: Viewer): Promise<Ticket[]> {
  const { empty } = await simulate('alerts');
  if (empty) return [];
  const data = await loadDashboardData();
  const visible = visibleProjects(viewer, data.projects);
  return data.tickets
    .filter((t) => t.type === 'blocker' && isOpen(t) && visible.some((p) => matchProjectSlug(p.slug, t.projectSlug)))
    .sort(byNewest);
}

export async function fetchProjectAnalytics(slug: string, viewer: Viewer): Promise<ProjectAnalytics> {
  const { empty } = await simulate('analytics');
  const data = await loadDashboardData();
  const record = empty ? undefined : visibleProjects(viewer, data.projects).find((p) => matchProjectSlug(p.slug, slug));
  if (!record) throw new ApiError('Project not found or you do not have access to it.', 404);
  const { memberIds: _members, ...rest } = record;
  void _members;
  return {
    ...rest,
    statusCounts: projectStatusCounts(record),
    myTicketCount: data.tickets.filter(
      (t) => matchProjectSlug(t.projectSlug, slug) && isMine(viewer)(t) && isOpen(t)
    ).length,
  };
}

/** Same visibility as fetchProjectAnalytics, so the ticket table matches the summary above it. */
export async function fetchProjectTickets(slug: string, viewer: Viewer): Promise<Ticket[]> {
  await simulate('analytics');
  const data = await loadDashboardData();
  if (!visibleProjects(viewer, data.projects).some((p) => matchProjectSlug(p.slug, slug))) return [];
  return data.tickets.filter((t) => matchProjectSlug(t.projectSlug, slug));
}
