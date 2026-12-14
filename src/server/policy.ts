import 'server-only';

// Stage 3: who may change what. Every write goes through one of these checks
// before it touches the database. The rules are the same ones the screens use
// (lib/permissions/rules.ts and the ticket rules), so the server and the UI
// can never disagree: the UI hides what the server would refuse.
//
// Reading stays open to everyone who is signed in.

import { canPerform, type UserContext } from '@/lib/permissions/usePermissions';
import type { PermissionAction } from '@/lib/permissions/rules';
import { getTicketPermissions } from '@/features/tickets/lib/ticketPermissions';
import { checkCanCreateSprint, isSuperAdmin } from '@/lib/auth/rbac-rules';
import type { PodMember, PodRole, User } from '@/types/auth-pod';
import type { TicketStatus } from '@/types/ticket';
import type { UpdateProjectInput } from '@/types/project';
import { check, db, HttpError } from './db';
import { canonicalSlug } from './repo';

const forbidden = (why: string) => new HttpError(403, why);

/** Pod ids are stored as "pod-fe"; links and tickets may say "fe". */
export const podKey = (podId: string) => {
  const id = podId.trim().toLowerCase();
  return id.startsWith('pod-') ? id : `pod-${id}`;
};

/** The user's role in each pod of a project, read from the database (never from the request). */
async function podRolesIn(user: User, slug: string): Promise<Record<string, PodRole>> {
  const rows = check(
    await db().from('pods').select('id, members').eq('project_slug', canonicalSlug(slug))
  ) as { id: string; members: PodMember[] | null }[];
  const roles: Record<string, PodRole> = {};
  for (const r of rows) {
    const me = (r.members ?? []).find((m) => m.userId === user.id);
    if (me) roles[r.id] = me.roleInPod;
  }
  return roles;
}

async function contextIn(user: User, slug: string): Promise<UserContext> {
  return { globalRole: user.globalRole, userPodRoles: await podRolesIn(user, slug) };
}

function require(ok: boolean, why: string) {
  if (!ok) throw forbidden(why);
}

// ── projects ────────────────────────────────────────────────────────────────

export function assertCanCreateProject(user: User) {
  require(canPerform({ globalRole: user.globalRole }, 'create_project'), 'Only Super Admins can create projects.');
}

/**
 * Super Admins can edit any project; a project's own lead can edit it.
 * Changing who leads it is Super Admin only.
 */
export async function assertCanUpdateProject(user: User, slug: string, input: Partial<UpdateProjectInput>) {
  if (isSuperAdmin(user.globalRole)) return;
  const { data, error } = await db()
    .from('projects')
    .select('project_lead')
    .or(`slug.eq.${canonicalSlug(slug)},id.eq.${canonicalSlug(slug)}`)
    .maybeSingle();
  check({ data, error });
  if (!data) throw new HttpError(404, 'Project not found.');
  const leadEmail = String((data.project_lead as { email?: string } | null)?.email ?? '').toLowerCase();
  require(
    !!leadEmail && leadEmail === user.email.toLowerCase(),
    'Only this project’s lead or a Super Admin can edit it.'
  );
  const newLead = input.projectLead?.email?.toLowerCase();
  require(!newLead || newLead === leadEmail, 'Only Super Admins can change a project’s lead.');
}

// ── pods ────────────────────────────────────────────────────────────────────

export function assertCanCreatePod(user: User) {
  require(canPerform({ globalRole: user.globalRole }, 'create_pod'), 'Only Project Leads and Super Admins can create pods.');
}

const leadIdOf = (members: PodMember[]) => members.find((m) => m.roleInPod === 'Pod Lead')?.userId ?? null;

/** Pod Leads may manage their own pod's members; changing who leads it needs a Project Lead or Super Admin. */
export async function assertCanSavePodMembers(user: User, slug: string, podId: string, before: PodMember[], after: PodMember[]) {
  const ctx = await contextIn(user, slug);
  const id = podKey(podId);
  require(canPerform(ctx, 'manage_pod_members', id), 'Only this pod’s lead, Project Leads and Super Admins can change its members.');
  if (leadIdOf(before) !== leadIdOf(after)) {
    require(canPerform(ctx, 'assign_pod_lead', id), 'Only Project Leads and Super Admins can choose a Pod Lead.');
  }
}

// ── sprints ─────────────────────────────────────────────────────────────────

/**
 * Sprints belong to the whole project: lead roles, or leading any of its pods.
 * Same rule as the "New sprint" button (SprintSection).
 */
export async function assertCanManageSprints(user: User, slug: string) {
  if (checkCanCreateSprint({ role: user.globalRole })) return;
  const ctx = await contextIn(user, slug);
  require(canPerform(ctx, 'manage_sprints'), 'Only Pod Leads, Project Leads and Super Admins can plan sprints.');
}

// ── tickets ─────────────────────────────────────────────────────────────────

async function ticketRules(user: User, slug: string, podId: string) {
  return getTicketPermissions(await contextIn(user, slug), podKey(podId));
}

export async function assertCanCreateTicket(user: User, slug: string, input: { podId?: string; assigneeId?: string | null; sprintId?: string | null }) {
  if (!input.podId) return; // the repo rejects it with a clearer message
  const rules = await ticketRules(user, slug, input.podId);
  require(rules.canCreate, 'Only this pod’s lead, Project Leads and Super Admins can create tickets.');
  if (input.assigneeId) require(rules.canAssign, 'Your role can’t assign tickets.');
  if (input.sprintId) require(rules.canPlanSprints, 'Your role can’t plan tickets into sprints.');
}

type TicketFacts = { podId: string; assigneeId: string | null; sprintId: string | null };

export async function assertCanUpdateTicket(
  user: User,
  slug: string,
  current: TicketFacts,
  input: { title?: string; description?: string; assigneeId?: string | null; sprintId?: string | null }
) {
  const rules = await ticketRules(user, slug, current.podId);
  if (input.assigneeId !== undefined && input.assigneeId !== current.assigneeId) {
    require(rules.canAssign, 'Your role can’t assign tickets.');
  }
  if (input.sprintId !== undefined && input.sprintId !== current.sprintId) {
    require(rules.canPlanSprints, 'Your role can’t plan tickets into sprints.');
  }
  if (input.title !== undefined || input.description !== undefined) {
    require(rules.canCreate || current.assigneeId === user.id, 'Only the assignee or a lead can edit this ticket.');
  }
}

export async function assertCanMoveTicket(user: User, slug: string, current: TicketFacts, status: TicketStatus) {
  const rules = await ticketRules(user, slug, current.podId);
  const why = rules.moveBlockedReason(status);
  if (why) throw forbidden(why);
}

export async function assertCanFlagBlocker(user: User, slug: string) {
  const ctx = await contextIn(user, slug);
  require(canPerform(ctx, 'flag_blocker' satisfies PermissionAction), 'Your role can’t flag blockers.');
}

// ── people ──────────────────────────────────────────────────────────────────

export function assertCanChangeRoles(user: User) {
  require(isSuperAdmin(user.globalRole), 'Only Super Admins can change roles.');
}
