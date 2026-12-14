import 'server-only';

// Builds the dashboard's inputs (project records + dashboard-shaped tickets)
// from the database, with the same calculation mock mode uses.

import { check, db } from './db';
import { listAllTicketRows } from './repo';
import {
  toDashboardPodCode,
  toDashboardTicketStatus,
  toDashboardTicketType,
} from '@/features/tickets/lib/ticketAdapter';
import { buildProjectRecords, initialsOf, type BuildPod, type BuildPerson } from '@/lib/dashboard/build';
import type { DashboardData } from '@/lib/dashboard/source';
import type { Person, Severity, Ticket } from '@/types/dashboard';
import type { ProjectPerson } from '@/types';

export async function dashboardData(): Promise<DashboardData> {
  const [people, projectRows, podRows, ticketRows] = await Promise.all([
    db().from('people').select('id, name, email').then(check) as Promise<BuildPerson[]>,
    db().from('projects').select('slug, name, status, project_lead, team_members').order('created_at', { ascending: false }).then(check) as Promise<
      { slug: string; name: string; status: string; project_lead: ProjectPerson; team_members: ProjectPerson[] }[]
    >,
    db().from('pods').select('project_slug, type, members').then(check) as Promise<
      { project_slug: string; type: BuildPod['type']; members: BuildPod['members'] }[]
    >,
    listAllTicketRows(),
  ]);

  const byId = new Map(people.map((p) => [p.id, { id: p.id, name: p.name, initials: initialsOf(p.name) } as Person]));
  const projectName = new Map(projectRows.map((p) => [p.slug, p.name]));

  const tickets: Ticket[] = ticketRows.map((r) => {
    const type = toDashboardTicketType(r.type);
    return {
      key: r.key,
      title: r.title,
      description: r.description,
      status: toDashboardTicketStatus(r.status),
      type,
      pod: toDashboardPodCode(r.pod_id),
      projectSlug: r.project_slug,
      projectName: projectName.get(r.project_slug) ?? r.project_slug,
      assignee: r.assignee_id ? byId.get(r.assignee_id) : undefined,
      severity: (r.severity as Severity | null) ?? (type === 'blocker' ? 'high' : undefined),
      updatedAt: r.updated_at,
    };
  });

  const projects = buildProjectRecords(
    projectRows.map((p) => ({ slug: p.slug, name: p.name, status: p.status, projectLead: p.project_lead, teamMembers: p.team_members })),
    podRows.map((p) => ({ projectSlug: p.project_slug, type: p.type, members: p.members })),
    tickets,
    people
  );

  return { projects, tickets };
}
