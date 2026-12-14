// The two inputs every dashboard calculation needs: project records and all
// tickets (dashboard shape). Mock mode uses the sample data; live mode gets the
// same shapes from /api/dashboard/data, built from Supabase.

import type { ProjectAnalytics, Ticket } from '@/types/dashboard';
import { OVERALL_PROGRESS, PROJECT_RECORDS } from '@/mocks/dashboard-data';
import { getUnifiedDashboardTickets } from '@/features/tickets/lib/ticketAdapter';
import { apiFetch, isLive } from '@/services/api/http';

/** A project as the dashboard sees it: progress, pods, and who is on it. */
export type DashboardProjectRecord = Omit<ProjectAnalytics, 'statusCounts' | 'myTicketCount'> & {
  memberIds: string[];
};

export interface DashboardData {
  projects: DashboardProjectRecord[];
  tickets: Ticket[];
  /** Fixed sample figures in mock mode; live mode calculates from projects. */
  overall?: { member: number; workspace: number };
}

// The dashboard's panels load at the same moment; while one request is in
// flight the others reuse it. Nothing is kept after it finishes.
let inFlight: Promise<DashboardData> | null = null;

export async function loadDashboardData(): Promise<DashboardData> {
  if (!isLive()) return { projects: PROJECT_RECORDS, tickets: getUnifiedDashboardTickets(), overall: OVERALL_PROGRESS };
  inFlight ??= apiFetch<DashboardData>('/api/dashboard/data').finally(() => {
    inFlight = null;
  });
  return inFlight;
}
