// The two inputs every dashboard calculation needs: project records and all
// tickets (dashboard shape). Mock mode builds them from what's saved in this
// browser; live mode gets them from /api/dashboard/data, built from Supabase.
// Both use the same calculation (./build).

import type { ProjectAnalytics, Ticket } from '@/types/dashboard';
import { MOCK_USERS } from '@/lib/mocks/pod-auth.mock';
import { mockStorageAdapter } from '@/services/api/mockAdapter';
import { podsApi } from '@/services/api/podsApi';
import { buildProjectRecords } from './build';
import { getUnifiedDashboardTickets, matchProjectSlug } from '@/features/tickets/lib/ticketAdapter';
import { apiFetch, isLive } from '@/services/api/http';

/** A project as the dashboard sees it: progress, pods, and who is on it. */
export type DashboardProjectRecord = Omit<ProjectAnalytics, 'statusCounts' | 'myTicketCount'> & {
  memberIds: string[];
};

export interface DashboardData {
  projects: DashboardProjectRecord[];
  tickets: Ticket[];
}

async function mockDashboardData(): Promise<DashboardData> {
  const [projects, pods] = await Promise.all([mockStorageAdapter.getProjects(), podsApi.listAllPods()]);
  const nameOf = (slug: string) => projects.find((p) => matchProjectSlug(p.slug, slug))?.name;
  const tickets = getUnifiedDashboardTickets().map((t) => ({ ...t, projectName: nameOf(t.projectSlug) ?? t.projectName }));
  return { projects: buildProjectRecords(projects, pods, tickets, MOCK_USERS), tickets };
}

// The dashboard's panels load at the same moment; while one request is in
// flight the others reuse it. Nothing is kept after it finishes.
let inFlight: Promise<DashboardData> | null = null;

export async function loadDashboardData(): Promise<DashboardData> {
  inFlight ??= (isLive() ? apiFetch<DashboardData>('/api/dashboard/data') : mockDashboardData()).finally(() => {
    inFlight = null;
  });
  return inFlight;
}
