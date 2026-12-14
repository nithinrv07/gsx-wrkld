// Pods data layer (Module 5, M9).
// Mock mode: built-in sample pods plus pods created in this browser (localStorage).
// When the backend lands, replace these function bodies with calls to
//   GET  /api/projects/{slug}/pods
//   POST /api/projects/{slug}/pods
// (see the Backend Requirements report). Components only depend on the return types.

import { MOCK_PODS, MOCK_USERS } from '@/lib/mocks/pod-auth.mock';
import { PROJECT_RECORDS } from '@/mocks/dashboard-data';
import { matchProjectSlug } from '@/features/tickets/lib/ticketAdapter';
import type { Pod, PodMember, PodType } from '@/types/auth-pod';
import type { Person } from '@/types/dashboard';
import { apiFetch, enc, HttpApiError, isLive } from './http';

export const POD_STORAGE_KEY = 'wrkld_mock_pods';

export const POD_TYPE_LABELS: Record<PodType, string> = {
  FE: 'Frontend',
  BE: 'Backend',
  INT: 'Integration',
  QA: 'Quality Assurance',
};

export const POD_TYPES = Object.keys(POD_TYPE_LABELS) as PodType[];

export interface CreatePodInput {
  name: string;
  type: PodType;
  /** User id of the Pod Lead, or null to leave the pod without a lead. */
  leadId: string | null;
}

/** Pod URLs use `pod-<type>` (pod-fe, pod-be, ...), one pod of each type per project. */
export const podIdFor = (type: PodType) => `pod-${type.toLowerCase()}`;

const today = () => new Date().toISOString().slice(0, 10);

/** A pod member for a person from the dashboard mock (real users come from MOCK_USERS). */
function memberFrom(person: Person, projectSlug: string, type: PodType, joinedDate: string): PodMember {
  const user = MOCK_USERS.find((u) => u.id === person.id);
  const [first, last = ''] = person.name.toLowerCase().split(' ');
  return {
    id: `mem-${projectSlug}-${type.toLowerCase()}-${person.id}`,
    userId: person.id,
    name: person.name,
    email: user?.email ?? `${first}@gsx.org`,
    githubHandle: user?.githubHandle ?? `${first}_${last.charAt(0)}`.replace(/_$/, ''),
    avatarUrl: user?.image ?? '',
    roleInPod: 'Pod Lead',
    joinedDate,
  };
}

/**
 * Built-in pods. The main project uses the Pod module's MOCK_PODS; every other
 * sample project gets one pod per type from the same records the dashboard and
 * project analytics use, so names, leads and boards agree everywhere.
 */
const BUILT_IN_PODS: Pod[] = [
  ...MOCK_PODS,
  ...PROJECT_RECORDS.filter((r) => !MOCK_PODS.some((p) => matchProjectSlug(p.projectSlug, r.slug))).flatMap((r) =>
    r.pods.map((p): Pod => {
      const members = p.lead ? [memberFrom(p.lead, r.slug, p.pod, '2026-09-01')] : [];
      return {
        id: podIdFor(p.pod),
        projectSlug: r.slug,
        name: `${POD_TYPE_LABELS[p.pod]} Pod`,
        type: p.pod,
        leadId: p.lead?.id ?? null,
        leadName: p.lead?.name,
        memberCount: members.length,
        members,
      };
    })
  ),
];

function readCreated(): Pod[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(POD_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as Pod[]) : [];
  } catch {
    return [];
  }
}

function writeCreated(pods: Pod[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POD_STORAGE_KEY, JSON.stringify(pods));
  } catch (err) {
    console.warn('Failed to persist pods to localStorage', err);
  }
}

/** Member lists edited on a pod page, keyed by "<project-slug>/<pod-id>". */
export const POD_MEMBERS_STORAGE_KEY = 'wrkld_mock_pod_members';
const memberKey = (projectSlug: string, podId: string) => `${projectSlug.toLowerCase()}/${podId.toLowerCase()}`;

function readMemberOverrides(): Record<string, PodMember[]> {
  if (typeof window === 'undefined') return {};
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(POD_MEMBERS_STORAGE_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, PodMember[]>) : {};
  } catch {
    return {};
  }
}

/** Apply saved member edits; the lead is whoever holds the Pod Lead role. */
function withSavedMembers(pod: Pod, overrides: Record<string, PodMember[]>): Pod {
  const members = overrides[memberKey(pod.projectSlug, pod.id)];
  if (!members) return pod;
  const lead = members.find((m) => m.roleInPod === 'Pod Lead');
  return { ...pod, members, memberCount: members.length, leadId: lead?.userId ?? null, leadName: lead?.name };
}

function allPods(): Pod[] {
  const overrides = readMemberOverrides();
  return [...BUILT_IN_PODS, ...readCreated()].map((p) => withSavedMembers(p, overrides));
}

function podsForProject(projectSlug: string): Pod[] {
  return allPods().filter((p) => matchProjectSlug(p.projectSlug, projectSlug));
}

function matchesPodId(pod: Pod, podId: string): boolean {
  const id = podId.toLowerCase();
  return pod.id.toLowerCase() === id || pod.type.toLowerCase() === id || podIdFor(pod.type) === id;
}

export const podsApi = {
  /** Every pod in every project (for the /pods directory). */
  async listAllPods(): Promise<Pod[]> {
    if (isLive()) return apiFetch<Pod[]>('/api/pods');
    return allPods();
  },

  async listPods(projectSlug: string): Promise<Pod[]> {
    if (isLive()) return apiFetch<Pod[]>(`/api/projects/${enc(projectSlug)}/pods`);
    return podsForProject(projectSlug);
  },

  /** A pod within one project. Scoped by project, so pod-fe in two projects never collide. */
  async getPod(projectSlug: string, podId: string): Promise<Pod | null> {
    if (isLive()) {
      try {
        return await apiFetch<Pod>(`/api/projects/${enc(projectSlug)}/pods/${enc(podId)}`);
      } catch (err) {
        if (err instanceof HttpApiError && err.status === 404) return null;
        throw err;
      }
    }
    return podsForProject(projectSlug).find((p) => matchesPodId(p, podId)) ?? null;
  },

  /** Save a pod's member list (add, remove, role change) so it survives a reload. */
  async saveMembers(projectSlug: string, podId: string, members: PodMember[]): Promise<Pod> {
    if (isLive()) {
      return apiFetch<Pod>(`/api/projects/${enc(projectSlug)}/pods/${enc(podId)}`, { method: 'PUT', body: { members } });
    }
    const pod = podsForProject(projectSlug).find((p) => matchesPodId(p, podId));
    if (!pod) throw new Error('Pod not found.');
    if (members.filter((m) => m.roleInPod === 'Pod Lead').length > 1) {
      throw new Error('A pod can have only one Pod Lead.');
    }
    const overrides = readMemberOverrides();
    overrides[memberKey(pod.projectSlug, pod.id)] = members;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(POD_MEMBERS_STORAGE_KEY, JSON.stringify(overrides));
      } catch (err) {
        console.warn('Failed to persist pod members to localStorage', err);
      }
    }
    return withSavedMembers(pod, overrides);
  },

  async createPod(projectSlug: string, input: CreatePodInput): Promise<Pod> {
    const slug = projectSlug.trim().toLowerCase();
    const name = input.name.trim();
    if (!slug) throw new Error('A project is required to create a pod.');
    if (name.length < 3) throw new Error('Pod name must be at least 3 characters.');
    if (!POD_TYPES.includes(input.type)) throw new Error(`Unknown pod type "${input.type}".`);

    if (!isLive() && podsForProject(slug).some((p) => p.type === input.type)) {
      throw new Error(`This project already has a ${POD_TYPE_LABELS[input.type]} pod.`);
    }

    let members: PodMember[] = [];
    let leadName: string | undefined;
    if (input.leadId) {
      const lead = MOCK_USERS.find((u) => u.id === input.leadId);
      if (!lead) throw new Error('The selected Pod Lead was not found.');
      leadName = lead.name;
      members = [memberFrom({ id: lead.id, name: lead.name, initials: '' }, slug, input.type, today())];
    }

    if (isLive()) {
      return apiFetch<Pod>(`/api/projects/${enc(slug)}/pods`, {
        method: 'POST',
        body: { name, type: input.type, lead: members[0] ?? null },
      });
    }

    const pod: Pod = {
      id: podIdFor(input.type),
      projectSlug: slug,
      name,
      type: input.type,
      leadId: input.leadId,
      leadName,
      memberCount: members.length,
      members,
    };

    writeCreated([...readCreated(), pod]);
    return pod;
  },
};
