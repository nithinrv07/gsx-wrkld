// Builds the dashboard's project records from projects, pods and tickets.
// Shared by mock mode (browser data) and live mode (server, from the database),
// so both calculate progress the same way: the share of tickets that are Done.

import { normalizeProjectStatus } from '@/constants/projectConfig';
import { matchProjectSlug } from '@/features/tickets/lib/ticketAdapter';
import type { Person, PodCode, StatusCounts, Ticket } from '@/types/dashboard';
import type { PodMember, PodType } from '@/types/auth-pod';
import type { ProjectPerson } from '@/types';
import type { DashboardProjectRecord } from './source';

export interface BuildProject {
  slug: string;
  name: string;
  status: string;
  projectLead: ProjectPerson;
  teamMembers: ProjectPerson[];
}

export interface BuildPod {
  projectSlug: string;
  type: PodType;
  members: PodMember[];
}

export interface BuildPerson {
  id: string;
  name: string;
  email: string;
}

const POD_ORDER: PodType[] = ['FE', 'BE', 'INT', 'QA'];

export const emptyCounts = (): StatusCounts => ({
  backlog: 0,
  todo: 0,
  'in-progress': 0,
  'pr-review': 0,
  'pod-lead-approved': 0,
  'ready-for-integration': 0,
  'integration-verified': 0,
  done: 0,
});

const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
export const initialsOf = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

export function buildProjectRecords(
  projects: BuildProject[],
  pods: BuildPod[],
  tickets: Ticket[],
  people: BuildPerson[]
): DashboardProjectRecord[] {
  const toPerson = (p: BuildPerson): Person => ({ id: p.id, name: p.name, initials: initialsOf(p.name) });
  const byId = new Map(people.map((p) => [p.id, toPerson(p)]));
  const byEmail = new Map(people.map((p) => [p.email.toLowerCase(), toPerson(p)]));
  // A project person who isn't a known user still gets a stable id from their email.
  const personFor = (p: ProjectPerson): Person =>
    byEmail.get(p.email.toLowerCase()) ?? {
      id: `email:${p.email.toLowerCase()}`,
      name: p.name,
      initials: p.initials || initialsOf(p.name),
    };

  return projects.map((p) => {
    const projectTickets = tickets.filter((t) => matchProjectSlug(t.projectSlug, p.slug));
    const projectPods = pods.filter((pod) => matchProjectSlug(pod.projectSlug, p.slug));
    const podProgress = [...projectPods]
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
      personFor(p.projectLead).id,
      ...p.teamMembers.map((m) => personFor(m).id),
      ...projectPods.flatMap((pod) => pod.members.map((m) => m.userId)),
    ]);
    return {
      slug: p.slug,
      name: p.name,
      status: normalizeProjectStatus(p.status),
      progress: pct(projectTickets.filter((t) => t.status === 'done').length, projectTickets.length),
      lead: personFor(p.projectLead),
      memberIds: [...memberIds],
      pods: podProgress,
    };
  });
}

/** Ticket counts per status for a project, from its pods. */
export const projectStatusCounts = (r: Pick<DashboardProjectRecord, 'pods'>): StatusCounts =>
  r.pods.reduce((acc, p) => {
    (Object.keys(acc) as (keyof StatusCounts)[]).forEach((k) => (acc[k] += p.statusCounts[k]));
    return acc;
  }, emptyCounts());
