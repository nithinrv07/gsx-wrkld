import 'server-only';

// Database reads and writes, returning the same shapes the frontend uses in
// mock mode (src/types). Validation reuses the frontend's own rules so both
// modes behave identically.

import { check, db, HttpError } from './db';
import {
  DEPARTMENT_CONFIG,
  cleanExtraFields,
  cleanTools,
  normalizeDepartment,
  normalizeProjectStatus,
  SLUG_REGEX,
  validateProjectDates,
} from '@/constants/projectConfig';
import { nextTicketKey, validateTicketInput } from '@/features/tickets/lib/ticketHelpers';
import { TICKET_STATUSES, TICKET_TYPES } from '@/constants/ticket-lifecycle';
import type {
  CreateProjectInput,
  CreateSprintInput,
  Project,
  ProjectFilters,
  ProjectPerson,
  Sprint,
  UpdateProjectInput,
} from '@/types';
import type {
  CreateTicketInput,
  Ticket,
  TicketDependency,
  TicketSprintOption,
  TicketStatus,
  UpdateTicketInput,
} from '@/types/ticket';
import type { Pod, PodMember, PodType } from '@/types/auth-pod';

// ── helpers ────────────────────────────────────────────────────────────────

/** The dashboard sample data calls the main project "wrkld"; its real slug is "wrkld-core". */
export const canonicalSlug = (slug: string) => {
  const s = slug.trim().toLowerCase();
  return s === 'wrkld' ? 'wrkld-core' : s;
};

const initialsOf = (name: string) =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

function toPerson(p: unknown): ProjectPerson {
  const o = (p ?? {}) as Record<string, unknown>;
  const name = String(o.name ?? '').trim();
  const email = String(o.email ?? '').trim();
  if (!name || !email) throw new HttpError(422, 'Each person needs a name and an email.');
  return { name, email, initials: String(o.initials ?? '') || initialsOf(name), ...(o.role ? { role: String(o.role) } : {}) };
}

function cleanTeam(members: ProjectPerson[], leadEmail: string): ProjectPerson[] {
  const seen = new Set([leadEmail.toLowerCase()]);
  return members.filter((m) => {
    const k = m.email.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ── projects ───────────────────────────────────────────────────────────────

type ProjectRow = {
  id: string; slug: string; name: string; description: string | null; status: string; department: string;
  project_lead: ProjectPerson; team_members: ProjectPerson[]; start_date: string; end_date: string;
  tools: string[]; extra_fields: Record<string, string>; ticket_prefix: string; created_at: string; updated_at: string;
};

const toProject = (r: ProjectRow): Project => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  description: r.description ?? undefined,
  status: normalizeProjectStatus(r.status),
  department: normalizeDepartment(r.department),
  projectLead: r.project_lead,
  teamMembers: r.team_members ?? [],
  startDate: r.start_date,
  targetDate: r.end_date,
  tools: r.tools ?? [],
  extraFields: r.extra_fields ?? {},
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

async function projectRow(slugOrId: string): Promise<ProjectRow> {
  const key = canonicalSlug(slugOrId);
  const { data, error } = await db().from('projects').select('*').or(`slug.eq.${key},id.eq.${key}`).maybeSingle();
  check({ data, error });
  if (!data) throw new HttpError(404, `Project "${slugOrId}" was not found.`);
  return data as ProjectRow;
}

export async function listProjects(filters: ProjectFilters = {}): Promise<Project[]> {
  const rows = check(await db().from('projects').select('*').order('created_at', { ascending: false })) as ProjectRow[];
  let result = rows.map(toProject);
  const q = filters.search?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug.includes(q) ||
        p.projectLead.name.toLowerCase().includes(q) ||
        p.teamMembers.some((m) => m.name.toLowerCase().includes(q)) ||
        p.tools.some((t) => t.toLowerCase().includes(q)) ||
        DEPARTMENT_CONFIG[p.department].label.toLowerCase().includes(q)
    );
  }
  if (filters.status && filters.status !== 'all') result = result.filter((p) => p.status === filters.status);
  if (filters.department && filters.department !== 'all') result = result.filter((p) => p.department === filters.department);
  return result;
}

export const getProject = async (slugOrId: string) => toProject(await projectRow(slugOrId));

export async function isSlugAvailable(slug: string, excludeId?: string): Promise<boolean> {
  const s = canonicalSlug(slug);
  const { data, error } = await db().from('projects').select('id').eq('slug', s).maybeSingle();
  check({ data, error });
  return !data || data.id === excludeId;
}

export async function createProject(input: Partial<CreateProjectInput>): Promise<Project> {
  const name = String(input.name ?? '').trim();
  const slug = String(input.slug ?? '').trim().toLowerCase();
  if (name.length < 3) throw new HttpError(422, 'Project name must be at least 3 characters.');
  if (!SLUG_REGEX.test(slug) || slug === 'wrkld') throw new HttpError(422, 'Slug can only contain lowercase letters, numbers and hyphens.');
  if (!input.startDate || !input.targetDate) throw new HttpError(422, 'Start and end dates are required.');
  const dateError = validateProjectDates(input.startDate, input.targetDate);
  if (dateError) throw new HttpError(422, dateError);
  if (!(await isSlugAvailable(slug))) throw new HttpError(409, `Project slug "${slug}" is already taken.`);

  const department = normalizeDepartment(input.department);
  const lead = toPerson(input.projectLead);
  const prefix = slug.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() || 'TKT';
  const row = {
    id: `prj-${Date.now()}`,
    slug,
    name,
    description: input.description?.trim() || null,
    status: normalizeProjectStatus(input.status ?? 'planning'),
    department,
    project_lead: lead,
    team_members: cleanTeam((input.teamMembers ?? []).map(toPerson), lead.email),
    start_date: input.startDate,
    end_date: input.targetDate,
    tools: cleanTools(input.tools),
    extra_fields: cleanExtraFields(department, input.extraFields),
    ticket_prefix: prefix,
  };
  return toProject(check(await db().from('projects').insert(row).select('*').single()) as ProjectRow);
}

export async function updateProject(slugOrId: string, input: Partial<UpdateProjectInput>): Promise<Project> {
  const existing = toProject(await projectRow(slugOrId));
  const department = input.department ? normalizeDepartment(input.department) : existing.department;
  const lead = input.projectLead ? toPerson(input.projectLead) : existing.projectLead;
  const startDate = input.startDate ?? existing.startDate;
  const endDate = input.targetDate ?? existing.targetDate;
  const dateError = validateProjectDates(startDate, endDate);
  if (dateError) throw new HttpError(422, dateError);
  if (input.name !== undefined && input.name.trim().length < 3) throw new HttpError(422, 'Project name must be at least 3 characters.');

  const patch = {
    name: input.name?.trim() ?? existing.name,
    description: input.description !== undefined ? input.description.trim() || null : existing.description ?? null,
    status: input.status ? normalizeProjectStatus(input.status) : existing.status,
    department,
    project_lead: lead,
    team_members: cleanTeam(input.teamMembers ? input.teamMembers.map(toPerson) : existing.teamMembers, lead.email),
    start_date: startDate,
    end_date: endDate,
    tools: input.tools ? cleanTools(input.tools) : existing.tools,
    extra_fields: cleanExtraFields(department, input.extraFields ?? existing.extraFields),
    updated_at: new Date().toISOString(),
  };
  return toProject(check(await db().from('projects').update(patch).eq('id', existing.id).select('*').single()) as ProjectRow);
}

// ── sprints ────────────────────────────────────────────────────────────────

type SprintRow = { id: string; project_id: string; name: string; start_date: string; end_date: string; status: string; goal: string | null; created_at: string };

const toSprint = (r: SprintRow, slug: string): Sprint => ({
  id: r.id,
  projectId: slug,
  name: r.name,
  startDate: r.start_date,
  endDate: r.end_date,
  status: r.status as Sprint['status'],
  goal: r.goal ?? undefined,
  createdAt: r.created_at,
});

export async function listSprints(slugOrId: string): Promise<Sprint[]> {
  const p = await projectRow(slugOrId);
  const rows = check(await db().from('sprints').select('*').eq('project_id', p.id).order('start_date', { ascending: false })) as SprintRow[];
  return rows.map((r) => toSprint(r, p.slug));
}

const SPRINT_STATUSES = ['planning', 'active', 'in-progress', 'review', 'completed'];

export async function createSprint(slugOrId: string, input: Partial<CreateSprintInput>): Promise<Sprint> {
  const p = await projectRow(slugOrId);
  const name = String(input.name ?? '').trim();
  if (name.length < 3) throw new HttpError(422, 'Sprint name must be at least 3 characters.');
  if (!input.startDate || !input.endDate) throw new HttpError(422, 'Start and end dates are required.');
  if (input.endDate <= input.startDate) throw new HttpError(422, 'End date must be strictly after the start date.');
  const status = input.status && SPRINT_STATUSES.includes(input.status) ? input.status : 'planning';
  const row = { id: `sp-${Date.now()}`, project_id: p.id, name, start_date: input.startDate, end_date: input.endDate, status, goal: input.goal?.trim() || null };
  return toSprint(check(await db().from('sprints').insert(row).select('*').single()) as SprintRow, p.slug);
}

// ── pods ───────────────────────────────────────────────────────────────────

type PodRow = { project_slug: string; id: string; name: string; type: PodType; members: PodMember[] };

function toPod(r: PodRow): Pod {
  const members = r.members ?? [];
  const lead = members.find((m) => m.roleInPod === 'Pod Lead');
  return { id: r.id, projectSlug: r.project_slug, name: r.name, type: r.type, leadId: lead?.userId ?? null, leadName: lead?.name, memberCount: members.length, members };
}

export async function listAllPods(): Promise<Pod[]> {
  return (check(await db().from('pods').select('*').order('created_at')) as PodRow[]).map(toPod);
}

export async function listPods(slug: string): Promise<Pod[]> {
  const s = canonicalSlug(slug);
  return (check(await db().from('pods').select('*').eq('project_slug', s).order('created_at')) as PodRow[]).map(toPod);
}

export async function getPod(slug: string, podId: string): Promise<Pod | null> {
  const id = podId.toLowerCase().startsWith('pod-') ? podId.toLowerCase() : `pod-${podId.toLowerCase()}`;
  const { data, error } = await db().from('pods').select('*').eq('project_slug', canonicalSlug(slug)).eq('id', id).maybeSingle();
  check({ data, error });
  return data ? toPod(data as PodRow) : null;
}

const POD_TYPES: PodType[] = ['FE', 'BE', 'INT', 'QA'];

export async function createPod(slug: string, input: { name?: string; type?: string; lead?: PodMember | null }): Promise<Pod> {
  const p = await projectRow(slug);
  const name = String(input.name ?? '').trim();
  if (name.length < 3) throw new HttpError(422, 'Pod name must be at least 3 characters.');
  const type = input.type as PodType;
  if (!POD_TYPES.includes(type)) throw new HttpError(422, `Unknown pod type "${String(input.type)}".`);
  const members = input.lead ? [{ ...input.lead, roleInPod: 'Pod Lead' }] : [];
  const { data, error } = await db().from('pods').insert({ project_slug: p.slug, id: `pod-${type.toLowerCase()}`, name, type, members }).select('*').single();
  if (error?.code === '23505') throw new HttpError(409, `This project already has a ${type} pod.`);
  return toPod(check({ data, error }) as PodRow);
}

export async function savePodMembers(slug: string, podId: string, members: PodMember[]): Promise<Pod> {
  if (!Array.isArray(members)) throw new HttpError(422, 'Members must be a list.');
  if (members.filter((m) => m.roleInPod === 'Pod Lead').length > 1) throw new HttpError(422, 'A pod can have only one Pod Lead.');
  const pod = await getPod(slug, podId);
  if (!pod) throw new HttpError(404, 'Pod not found.');
  return toPod(check(await db().from('pods').update({ members }).eq('project_slug', pod.projectSlug).eq('id', pod.id).select('*').single()) as PodRow);
}

// ── tickets ────────────────────────────────────────────────────────────────

type TicketRow = {
  key: string; project_slug: string; pod_id: string; title: string; description: string; type: Ticket['type'];
  status: TicketStatus; assignee_id: string | null; sprint_id: string | null; severity: string | null; created_at: string; updated_at: string;
};

const toTicket = (r: TicketRow): Ticket => ({
  key: r.key, projectSlug: r.project_slug, podId: r.pod_id, title: r.title, description: r.description, type: r.type,
  status: r.status, assigneeId: r.assignee_id, sprintId: r.sprint_id, createdAt: r.created_at, updatedAt: r.updated_at,
});

const STATUS_IDS = TICKET_STATUSES.map((s) => s.id);
const TYPE_IDS = TICKET_TYPES.map((t) => t.id);

export async function listTickets(slug: string): Promise<Ticket[]> {
  return (check(await db().from('tickets').select('*').eq('project_slug', canonicalSlug(slug)).order('created_at')) as TicketRow[]).map(toTicket);
}

/** All tickets (for dashboard roll-ups), with severity for blocker flags. */
export async function listAllTicketRows(): Promise<TicketRow[]> {
  return check(await db().from('tickets').select('*').order('updated_at', { ascending: false })) as TicketRow[];
}

async function ticketRow(key: string): Promise<TicketRow> {
  const { data, error } = await db().from('tickets').select('*').eq('key', key).maybeSingle();
  check({ data, error });
  if (!data) throw new HttpError(404, `Ticket ${key} was not found.`);
  return data as TicketRow;
}

export async function listTicketSprints(slug: string): Promise<TicketSprintOption[]> {
  return (await listSprints(slug)).map((s) => ({ id: s.id, name: s.name, startDate: s.startDate, endDate: s.endDate }));
}

export async function createTicket(slug: string, input: Partial<CreateTicketInput>): Promise<Ticket> {
  const p = await projectRow(slug);
  const errors = validateTicketInput({ title: String(input.title ?? '') });
  if (errors.title) throw new HttpError(422, errors.title);
  if (!input.type || !TYPE_IDS.includes(input.type)) throw new HttpError(422, 'Unknown ticket type.');
  if (!input.podId) throw new HttpError(422, 'A ticket belongs to a pod.');

  // Keys are numbered across every ticket with this prefix, so they never collide.
  for (let attempt = 0; attempt < 3; attempt++) {
    const existing = check(await db().from('tickets').select('key').like('key', `${p.ticket_prefix}-%`)) as { key: string }[];
    const row = {
      key: nextTicketKey(p.ticket_prefix, existing.map((e) => e.key)),
      project_slug: p.slug,
      pod_id: input.podId,
      title: String(input.title).trim(),
      description: String(input.description ?? '').trim(),
      type: input.type,
      status: 'backlog',
      assignee_id: input.assigneeId ?? null,
      sprint_id: input.sprintId ?? null,
    };
    const { data, error } = await db().from('tickets').insert(row).select('*').single();
    if (error?.code === '23505') continue; // someone took the key; try the next one
    return toTicket(check({ data, error }) as TicketRow);
  }
  throw new HttpError(409, 'Could not allocate a ticket key. Try again.');
}

export async function updateTicket(slug: string, key: string, input: Partial<UpdateTicketInput>): Promise<Ticket> {
  const current = await ticketRow(key);
  if (current.project_slug !== canonicalSlug(slug)) throw new HttpError(404, `Ticket ${key} was not found.`);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.title !== undefined) {
    const errors = validateTicketInput({ title: input.title });
    if (errors.title) throw new HttpError(422, errors.title);
    patch.title = input.title.trim();
  }
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.assigneeId !== undefined) patch.assignee_id = input.assigneeId;
  if (input.sprintId !== undefined) patch.sprint_id = input.sprintId;
  return toTicket(check(await db().from('tickets').update(patch).eq('key', key).select('*').single()) as TicketRow);
}

export async function moveTicket(slug: string, key: string, status: unknown): Promise<Ticket> {
  if (typeof status !== 'string' || !STATUS_IDS.includes(status as TicketStatus)) throw new HttpError(422, `Unknown status ${String(status)}.`);
  const current = await ticketRow(key);
  if (current.project_slug !== canonicalSlug(slug)) throw new HttpError(404, `Ticket ${key} was not found.`);
  return toTicket(check(await db().from('tickets').update({ status, updated_at: new Date().toISOString() }).eq('key', key).select('*').single()) as TicketRow);
}

export async function getTicket(key: string): Promise<Ticket> {
  return toTicket(await ticketRow(key));
}

export async function listDependencies(slug: string): Promise<TicketDependency[]> {
  const rows = check(await db().from('ticket_dependencies').select('ticket_key, blocked_by_key').eq('project_slug', canonicalSlug(slug))) as { ticket_key: string; blocked_by_key: string }[];
  return rows.map((r) => ({ ticketKey: r.ticket_key, blockedByKey: r.blocked_by_key }));
}

export async function addDependency(slug: string, dep: Partial<TicketDependency>): Promise<TicketDependency> {
  const s = canonicalSlug(slug);
  if (!dep.ticketKey || !dep.blockedByKey) throw new HttpError(422, 'Both tickets are required.');
  if (dep.ticketKey === dep.blockedByKey) throw new HttpError(422, 'A ticket can’t block itself.');
  const reverse = check(await db().from('ticket_dependencies').select('ticket_key').eq('ticket_key', dep.blockedByKey).eq('blocked_by_key', dep.ticketKey)) as unknown[];
  if (reverse.length) throw new HttpError(422, `${dep.blockedByKey} is already blocked by ${dep.ticketKey}. Two tickets can’t block each other.`);
  const { error } = await db().from('ticket_dependencies').insert({ project_slug: s, ticket_key: dep.ticketKey, blocked_by_key: dep.blockedByKey });
  if (error?.code === '23505') return { ticketKey: dep.ticketKey, blockedByKey: dep.blockedByKey };
  check({ data: null, error });
  return { ticketKey: dep.ticketKey, blockedByKey: dep.blockedByKey };
}

export async function removeDependency(slug: string, dep: Partial<TicketDependency>): Promise<void> {
  if (!dep.ticketKey || !dep.blockedByKey) throw new HttpError(422, 'Both tickets are required.');
  check(await db().from('ticket_dependencies').delete().eq('project_slug', canonicalSlug(slug)).eq('ticket_key', dep.ticketKey).eq('blocked_by_key', dep.blockedByKey));
}
