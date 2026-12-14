import 'server-only';

// Builds the dashboard's inputs (project records + dashboard-shaped tickets)
// from the database. Progress = share of tickets that are Done.

import { check, db } from './db';
import { listAllTicketRows } from './repo';
import { normalizeProjectStatus } from '@/constants/projectConfig';
import {
  toDashboardPodCode,
  toDashboardTicketStatus,
  toDashboardTicketType,
} from '@/features/tickets/lib/ticketAdapter';
import type { DashboardData, DashboardProjectRecord } from '@/lib/dashboard/source';
import type { Person, PodCode, Severity, StatusCounts, Ticket } from '@/types/dashboard';
import type { PodMember, PodType } from '@/types/auth-pod';
import type { ProjectPerson } from '@/types';

const POD_ORDER: PodType[] = ['FE', 'BE', 'INT', 'QA'];

const emptyCounts = (): StatusCounts => ({
  backlog: 0, todo: 0, 'in-progress': 0, 'pr-review': 0,
  'pod-lead-approved': 0, 'ready-for-integration': 0, 'integration-verified': 0, done: 0,
});

const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
const initialsOf = (name: string) => name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

export async function dashboardData(): Promise<DashboardData> {
  const [peopleRows, projectRows, podRows, ticketRows] = await Promise.all([
    db().from('people').select('id, name, email, initials').then(check) as Promise<{ id: string; name: string; email: string; initials: string }[]>,
    db().from('projects').select('slug, name, status, project_lead, team_members').order('created_at', { ascending: false }).then(check) as Promise<
      { slug: string; name: string; status: string; project_lead: ProjectPerson; team_members: ProjectPerson[] }[]
    >,
    db().from('pods').select('project_slug, type, members').then(check) as Promise<{ project_slug: string; type: PodType; members: PodMember[] }[]>,
    listAllTicketRows(),
  ]);

  const byId = new Map(peopleRows.map((p) => [p.id, { id: p.id, name: p.name, initials: p.initials || initialsOf(p.name) } as Person]));
  const byEmail = new Map(peopleRows.map((p) => [p.email.toLowerCase(), byId.get(p.id)!]));
  const personFor = (p: ProjectPerson): Person =>
    byEmail.get(p.email.toLowerCase()) ?? { id: `email:${p.email.toLowerCase()}`, name: p.name, initials: p.initials || initialsOf(p.name) };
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

  const projects: DashboardProjectRecord[] = projectRows.map((p) => {
    const projectTickets = tickets.filter((t) => t.projectSlug === p.slug);
    const pods = podRows
      .filter((pod) => pod.project_slug === p.slug)
      .sort((a, b) => POD_ORDER.indexOf(a.type) - POD_ORDER.indexOf(b.type))
      .map((pod) => {
        const podTickets = projectTickets.filter((t) => t.pod === (pod.type as PodCode));
        const counts = emptyCounts();
        for (const t of podTickets) counts[t.status]++;
        const lead = pod.members.find((m) => m.roleInPod === 'Pod Lead');
        return {
          pod: pod.type as PodCode,
          progress: pct(counts.done, podTickets.length),
          lead: lead ? byId.get(lead.userId) ?? { id: lead.userId, name: lead.name, initials: initialsOf(lead.name) } : undefined,
          statusCounts: counts,
        };
      });
    const memberIds = new Set<string>([
      personFor(p.project_lead).id,
      ...p.team_members.map((m) => personFor(m).id),
      ...podRows.filter((pod) => pod.project_slug === p.slug).flatMap((pod) => pod.members.map((m) => m.userId)),
    ]);
    return {
      slug: p.slug,
      name: p.name,
      status: normalizeProjectStatus(p.status),
      progress: pct(projectTickets.filter((t) => t.status === 'done').length, projectTickets.length),
      lead: personFor(p.project_lead),
      memberIds: [...memberIds],
      pods,
    };
  });

  return { projects, tickets };
}
