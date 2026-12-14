/**
 * Dashboard data access. Calculations run on project records + tickets from
 * loadDashboardData(): sample data in mock mode, Supabase via /api in live mode.
 * Components only depend on the return types.
 *
 * Dev helpers (mock mode only) — append to the URL to preview states:
 *   ?mock=error          every dashboard request fails
 *   ?mock=error:alerts   only the blocker alerts request fails
 *   ?mock=empty          the user has no projects, tickets or blockers
 *   ?mock=slow           3s latency to inspect loading skeletons
 */
import { DashboardSummary, ProjectAnalytics, ProjectSummary, StatusCounts, Ticket, Viewer } from '@/types/dashboard';
import { PROJECT_RECORDS, projectStatusCounts } from '@/mocks/dashboard-data';
import { loadDashboardData, type DashboardProjectRecord } from './source';
import { isLive } from '@/services/api/http';
import { can } from './permissions';
import { mockStorageAdapter } from '@/services/api/mockAdapter';
import { matchProjectSlug } from '@/features/tickets/lib/ticketAdapter';
import { podsApi } from '@/services/api/podsApi';
import { normalizeProjectStatus } from '@/constants/projectConfig';

const emptyCounts = (): StatusCounts => ({
  backlog: 0,
  todo: 0,
  'in-progress': 0,
  'pr-review': 0,
  'pod-lead-approved': 0,
  'ready-for-integration': 0,
  'integration-verified': 0,
  done: 0,
});

const initialsOf = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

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

export async function fetchDashboardSummary(viewer: Viewer): Promise<DashboardSummary> {
  const { empty } = await simulate('summary');
  const data = await loadDashboardData();
  const allTickets = data.tickets;
  const projects = empty ? [] : visibleProjects(viewer, data.projects);
  const slugs = new Set(projects.map((p) => p.slug));
  const mine = empty ? [] : allTickets.filter(isMine(viewer));
  const inScope = (t: Ticket) => !empty && slugs.has(t.projectSlug);

  const summaries: ProjectSummary[] = projects.map((p) => ({
    slug: p.slug,
    name: p.name,
    status: p.status,
    progress: p.progress,
    lead: p.lead,
    myTicketCount: mine.filter((t) => matchProjectSlug(t.projectSlug, p.slug) && isOpen(t)).length,
  }));

  return {
    overallProgress: empty
      ? 0
      : data.overall
      ? can(viewer.role, 'projects:view-all')
        ? data.overall.workspace
        : data.overall.member
      : average(projects.map((p) => p.progress)),
    stats: {
      projects: summaries.length,
      assignedTickets: mine.filter(isOpen).length,
      openBlockers: allTickets.filter((t) => inScope(t) && t.type === 'blocker' && isOpen(t)).length,
      // Pod Leads see their own pod's review queue; Project Leads and above see all pods.
      awaitingReview: can(viewer.role, 'tickets:view-review-queue')
        ? allTickets.filter(
            (t) =>
              inScope(t) &&
              t.status === 'pr-review' &&
              (viewer.role !== 'Pod Lead' || t.pod === viewer.pod)
          ).length
        : undefined,
    },
    projects: summaries,
  };
}

export async function fetchMyTickets(viewer: Viewer): Promise<Ticket[]> {
  const { empty } = await simulate('tickets');
  if (empty) return [];
  const allTickets = (await loadDashboardData()).tickets;
  return allTickets.filter(isMine(viewer)).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

/** Open, manually created Blocker Flag tickets. No automatic escalation (out of MVP scope). */
export async function fetchOpenBlockers(viewer: Viewer): Promise<Ticket[]> {
  const { empty } = await simulate('alerts');
  if (empty) return [];
  const data = await loadDashboardData();
  const allTickets = data.tickets;
  const slugs = new Set(visibleProjects(viewer, data.projects).map((p) => p.slug));
  return allTickets.filter((t) => t.type === 'blocker' && isOpen(t) && slugs.has(t.projectSlug)).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

// Projects and the dashboard share the same five statuses.
const toDashboardProjectStatus = normalizeProjectStatus;

export async function fetchProjectAnalytics(slug: string, viewer: Viewer): Promise<ProjectAnalytics> {
  const { empty } = await simulate('analytics');
  const data = await loadDashboardData();
  const allTickets = data.tickets;
  let record = visibleProjects(viewer, data.projects).find((p) => matchProjectSlug(p.slug, slug));
  // Live mode: every project is in data.projects. Mock mode: projects created on
  // /projects aren't in the sample records, so build a record for them.
  if (!record && !empty && !isLive()) {
    try {
      const proj = await mockStorageAdapter.getProjectBySlug(slug);
      if (proj) {
        record = {
          slug: proj.slug,
          name: proj.name,
          status: toDashboardProjectStatus(proj.status),
          progress: 0,
          lead: { id: 'lead', name: proj.projectLead.name, initials: proj.projectLead.initials },
          memberIds: [viewer.id],
          // Only the pods this project really has (none yet for a new project),
          // so the progress section never links to a pod that doesn't exist.
          pods: (await podsApi.listPods(proj.slug)).map((pod) => ({
            pod: pod.type,
            progress: 0,
            lead: pod.leadId && pod.leadName ? { id: pod.leadId, name: pod.leadName, initials: initialsOf(pod.leadName) } : undefined,
            statusCounts: emptyCounts(),
          })),
        };
      }
    } catch {
      // Not found in storage adapter either
    }
  }
  if (empty || !record) throw new ApiError('Project not found or you do not have access to it.', 404);
  const { memberIds: _members, ...rest } = record;
  void _members;

  const projectTickets = allTickets.filter((t) => matchProjectSlug(t.projectSlug, slug));
  const updatedPods = rest.pods.map((p) => {
    const podTickets = projectTickets.filter((t) => t.pod === p.pod);
    if (podTickets.length === 0) return p;
    const podCounts: StatusCounts = {
      backlog: 0,
      todo: 0,
      'in-progress': 0,
      'pr-review': 0,
      'pod-lead-approved': 0,
      'ready-for-integration': 0,
      'integration-verified': 0,
      done: 0,
    };
    for (const t of podTickets) {
      if (podCounts[t.status] !== undefined) podCounts[t.status]++;
    }
    return {
      ...p,
      statusCounts: podCounts,
    };
  });

  const computedStatusCounts: StatusCounts = projectTickets.length > 0
    ? updatedPods.reduce((acc, p) => {
        (Object.keys(acc) as (keyof StatusCounts)[]).forEach((k) => (acc[k] += p.statusCounts[k]));
        return acc;
      }, {
        backlog: 0,
        todo: 0,
        'in-progress': 0,
        'pr-review': 0,
        'pod-lead-approved': 0,
        'ready-for-integration': 0,
        'integration-verified': 0,
        done: 0,
      })
    : projectStatusCounts(record);

  return {
    ...rest,
    pods: updatedPods,
    statusCounts: computedStatusCounts,
    myTicketCount: allTickets.filter((t) => matchProjectSlug(t.projectSlug, slug) && isMine(viewer)(t) && isOpen(t)).length,
  };
}

export async function fetchProjectTickets(slug: string, viewer: Viewer): Promise<Ticket[]> {
  await simulate('analytics');
  const data = await loadDashboardData();
  if (isLive()) {
    if (!visibleProjects(viewer, data.projects).some((p) => matchProjectSlug(p.slug, slug))) return [];
    return data.tickets.filter((t) => matchProjectSlug(t.projectSlug, slug));
  }
  // Same visibility as fetchProjectAnalytics: sample projects follow membership;
  // any other project that exists (e.g. created on /projects) is visible, so its
  // ticket table matches the progress summary above it.
  const isSample = PROJECT_RECORDS.some((p) => matchProjectSlug(p.slug, slug));
  if (isSample && !visibleProjects(viewer, data.projects).some((p) => matchProjectSlug(p.slug, slug))) return [];
  if (!isSample) {
    try {
      await mockStorageAdapter.getProjectBySlug(slug);
    } catch {
      return [];
    }
  }
  return data.tickets.filter((t) => matchProjectSlug(t.projectSlug, slug));
}
