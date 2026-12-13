import {
  Project,
  ProjectFilters,
  CreateProjectInput,
  UpdateProjectInput,
  Sprint,
  CreateSprintInput,
} from '@/types';
import { INITIAL_PROJECTS } from '../fixtures/projects';
import {
  DEPARTMENT_CONFIG,
  cleanExtraFields,
  cleanTools,
  normalizeDepartment,
  normalizeProjectStatus,
} from '@/constants/projectConfig';
import type { ProjectPerson } from '@/types/project';
import { INITIAL_SPRINTS } from '../fixtures/sprints';

const STORAGE_KEY_PROJECTS = 'wrkld_mock_projects';
const STORAGE_KEY_SPRINTS = 'wrkld_mock_sprints';

const SIMULATED_DELAY_MS = 250;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const initialsOf = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

function toPerson(p: { name: string; email: string; initials?: string; role?: string }): ProjectPerson {
  const name = p.name.trim();
  return { name, email: p.email.trim(), initials: p.initials || initialsOf(name), ...(p.role ? { role: p.role } : {}) };
}

/** One entry per email (case-insensitive), lead excluded. */
function cleanTeam(members: ProjectPerson[], leadEmail: string): ProjectPerson[] {
  const seen = new Set([leadEmail.toLowerCase()]);
  return members.filter((m) => {
    const key = m.email.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** End date may equal the start date but not come before it. */
export function validateProjectDates(startDate: string, endDate: string): string | null {
  if (!startDate || !endDate) return null;
  return endDate < startDate ? 'End date can\'t be before the start date.' : null;
}

/**
 * Fill in fields added later (department, start date, team, tools, extra fields)
 * and convert old statuses, so projects saved by earlier versions keep working.
 */
export function normalizeProject(raw: Project): Project {
  const department = normalizeDepartment(raw.department);
  return {
    ...raw,
    status: normalizeProjectStatus(raw.status),
    department,
    startDate: raw.startDate || (raw.createdAt ?? '').slice(0, 10) || raw.targetDate,
    teamMembers: Array.isArray(raw.teamMembers) ? raw.teamMembers : [],
    tools: cleanTools(raw.tools),
    extraFields: cleanExtraFields(department, raw.extraFields),
  };
}

class MockStorageAdapter {
  private projects: Project[] = INITIAL_PROJECTS.map(normalizeProject);
  private sprints: Sprint[] = [...INITIAL_SPRINTS];
  private initialized = false;

  private initFromStorage() {
    if (this.initialized) return;
    if (typeof window !== 'undefined') {
      try {
        const storedProjects = localStorage.getItem(STORAGE_KEY_PROJECTS);
        if (storedProjects) {
          this.projects = (JSON.parse(storedProjects) as Project[]).map(normalizeProject);
        } else {
          localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(this.projects));
        }

        const storedSprints = localStorage.getItem(STORAGE_KEY_SPRINTS);
        if (storedSprints) {
          this.sprints = JSON.parse(storedSprints);
        } else {
          localStorage.setItem(STORAGE_KEY_SPRINTS, JSON.stringify(this.sprints));
        }
      } catch (err) {
        console.warn('LocalStorage not available, falling back to memory storage', err);
      }
    }
    this.initialized = true;
  }

  private persist() {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(this.projects));
        localStorage.setItem(STORAGE_KEY_SPRINTS, JSON.stringify(this.sprints));
      } catch (err) {
        console.warn('Failed to persist to localStorage', err);
      }
    }
  }

  public resetToFixtures() {
    this.projects = [...INITIAL_PROJECTS];
    this.sprints = [...INITIAL_SPRINTS];
    this.persist();
  }

  // --- Project Operations ---

  async getProjects(filters?: ProjectFilters): Promise<Project[]> {
    this.initFromStorage();
    await sleep(SIMULATED_DELAY_MS);

    let result = [...this.projects];

    if (filters?.search && filters.search.trim().length > 0) {
      const q = filters.search.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.projectLead.name.toLowerCase().includes(q) ||
          p.teamMembers.some((m) => m.name.toLowerCase().includes(q)) ||
          p.tools.some((t) => t.toLowerCase().includes(q)) ||
          DEPARTMENT_CONFIG[p.department].label.toLowerCase().includes(q)
      );
    }

    if (filters?.status && filters.status !== 'all') {
      result = result.filter((p) => p.status === filters.status);
    }

    if (filters?.department && filters.department !== 'all') {
      result = result.filter((p) => p.department === filters.department);
    }

    // Sort by creation date descending
    return result.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getProjectBySlug(slug: string): Promise<Project> {
    this.initFromStorage();
    await sleep(SIMULATED_DELAY_MS);

    const project = this.projects.find(
      (p) =>
        p.slug.toLowerCase() === slug.toLowerCase() ||
        p.id.toLowerCase() === slug.toLowerCase() ||
        (slug.toLowerCase() === 'wrkld' && p.slug.toLowerCase() === 'wrkld-core') ||
        (slug.toLowerCase() === 'wrkld-core' && p.slug.toLowerCase() === 'wrkld')
    );
    if (!project) {
      throw new Error(`Project with slug "${slug}" not found.`);
    }
    return { ...project };
  }

  async getProjectById(id: string): Promise<Project> {
    this.initFromStorage();
    await sleep(SIMULATED_DELAY_MS);

    const project = this.projects.find(
      (p) =>
        p.id.toLowerCase() === id.toLowerCase() ||
        p.slug.toLowerCase() === id.toLowerCase() ||
        (id.toLowerCase() === 'wrkld' && p.slug.toLowerCase() === 'wrkld-core') ||
        (id.toLowerCase() === 'wrkld-core' && p.slug.toLowerCase() === 'wrkld')
    );
    if (!project) {
      throw new Error(`Project with ID "${id}" not found.`);
    }
    return { ...project };
  }

  async isSlugUnique(slug: string, excludeId?: string): Promise<boolean> {
    this.initFromStorage();
    const normalized = slug.trim().toLowerCase();
    const exists = this.projects.some((p) => {
      if (p.id === excludeId) return false;
      const existing = p.slug.toLowerCase();
      if (existing === normalized) return true;
      if (
        (normalized === 'wrkld' && existing === 'wrkld-core') ||
        (normalized === 'wrkld-core' && existing === 'wrkld')
      ) {
        return true;
      }
      return false;
    });
    return !exists;
  }

  async createProject(input: CreateProjectInput): Promise<Project> {
    this.initFromStorage();
    await sleep(SIMULATED_DELAY_MS);

    const normalizedSlug = input.slug.trim().toLowerCase();
    const isUnique = await this.isSlugUnique(normalizedSlug);
    if (!isUnique) {
      throw new Error(`Project slug "${normalizedSlug}" is already taken.`);
    }

    const dateError = validateProjectDates(input.startDate, input.targetDate);
    if (dateError) throw new Error(dateError);

    const department = normalizeDepartment(input.department);
    const projectLead = toPerson(input.projectLead);
    const now = new Date().toISOString();

    const newProject: Project = {
      id: `prj-${Date.now()}`,
      name: input.name.trim(),
      slug: normalizedSlug,
      description: input.description?.trim(),
      status: normalizeProjectStatus(input.status ?? 'planning'),
      department,
      projectLead,
      teamMembers: cleanTeam((input.teamMembers ?? []).map(toPerson), projectLead.email),
      startDate: input.startDate,
      targetDate: input.targetDate,
      tools: cleanTools(input.tools),
      extraFields: cleanExtraFields(department, input.extraFields),
      createdAt: now,
      updatedAt: now,
    };

    this.projects.unshift(newProject);
    this.persist();
    return { ...newProject };
  }

  async updateProject(slugOrId: string, input: UpdateProjectInput): Promise<Project> {
    this.initFromStorage();
    await sleep(SIMULATED_DELAY_MS);

    const index = this.projects.findIndex(
      (p) =>
        p.slug.toLowerCase() === slugOrId.toLowerCase() ||
        p.id.toLowerCase() === slugOrId.toLowerCase() ||
        (slugOrId.toLowerCase() === 'wrkld' && p.slug.toLowerCase() === 'wrkld-core') ||
        (slugOrId.toLowerCase() === 'wrkld-core' && p.slug.toLowerCase() === 'wrkld')
    );
    if (index === -1) {
      throw new Error(`Project with identifier "${slugOrId}" not found.`);
    }

    const existing = this.projects[index];
    const department = input.department ? normalizeDepartment(input.department) : existing.department;
    const projectLead = input.projectLead ? { ...existing.projectLead, ...toPerson(input.projectLead) } : existing.projectLead;
    const startDate = input.startDate ?? existing.startDate;
    const targetDate = input.targetDate ?? existing.targetDate;
    const dateError = validateProjectDates(startDate, targetDate);
    if (dateError) throw new Error(dateError);

    const updated: Project = {
      ...existing,
      name: input.name?.trim() ?? existing.name,
      description: input.description !== undefined ? input.description.trim() : existing.description,
      status: input.status ? normalizeProjectStatus(input.status) : existing.status,
      department,
      projectLead,
      teamMembers: cleanTeam(input.teamMembers ? input.teamMembers.map(toPerson) : existing.teamMembers, projectLead.email),
      startDate,
      targetDate,
      tools: input.tools ? cleanTools(input.tools) : existing.tools,
      // Changing department drops fields the new department doesn't define.
      extraFields: cleanExtraFields(department, input.extraFields ?? existing.extraFields),
      updatedAt: new Date().toISOString(),
    };

    this.projects[index] = updated;
    this.persist();
    return { ...updated };
  }

  // --- Sprint Operations ---

  async getSprintsByProject(projectSlugOrId: string): Promise<Sprint[]> {
    this.initFromStorage();
    await sleep(SIMULATED_DELAY_MS);

    const normalized = projectSlugOrId.trim().toLowerCase();
    const project = this.projects.find(
      (p) =>
        p.slug.toLowerCase() === normalized ||
        p.id.toLowerCase() === normalized ||
        (normalized === 'wrkld' && p.slug.toLowerCase() === 'wrkld-core') ||
        (normalized === 'wrkld-core' && p.slug.toLowerCase() === 'wrkld')
    );
    const validIds = new Set<string>([normalized]);
    if (project) {
      validIds.add(project.id.toLowerCase());
      validIds.add(project.slug.toLowerCase());
    }
    if (normalized === 'wrkld' || normalized === 'wrkld-core') {
      validIds.add('wrkld');
      validIds.add('wrkld-core');
    }

    const sprints = this.sprints.filter(
      (s) => validIds.has(s.projectId.toLowerCase())
    );

    // Sort: active first, then planning, then in-progress, then by start date descending
    return [...sprints].sort(
      (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
    );
  }

  async createSprint(
    projectSlugOrId: string,
    input: CreateSprintInput
  ): Promise<Sprint> {
    this.initFromStorage();
    await sleep(SIMULATED_DELAY_MS);

    if (new Date(input.endDate) <= new Date(input.startDate)) {
      throw new Error('End date must be strictly after the start date.');
    }

    const newSprint: Sprint = {
      id: `sp-${Date.now()}`,
      projectId: projectSlugOrId.trim().toLowerCase(),
      name: input.name.trim(),
      startDate: input.startDate,
      endDate: input.endDate,
      status: input.status || 'planning',
      goal: input.goal?.trim(),
      createdAt: new Date().toISOString(),
    };

    this.sprints.unshift(newSprint);
    this.persist();
    return { ...newSprint };
  }
}

export const mockStorageAdapter = new MockStorageAdapter();
