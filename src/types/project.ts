import type { Department, ProjectStatus } from '@/constants/projectConfig';

export type { Department, ProjectStatus } from '@/constants/projectConfig';

/** A person on a project: its lead or a team member. */
export interface ProjectPerson {
  name: string;
  email: string;
  avatarUrl?: string;
  initials: string;
  role?: string;
}

export type ProjectLead = ProjectPerson;

export interface Project {
  id: string;
  name: string;
  slug: string;
  description?: string;
  status: ProjectStatus;
  /** Which kind of team runs it; decides tool presets and optional fields. */
  department: Department;
  projectLead: ProjectLead;
  teamMembers: ProjectPerson[];
  startDate: string; // ISO date (YYYY-MM-DD)
  /** End date (ISO YYYY-MM-DD). Named targetDate for compatibility with stored data. */
  targetDate: string;
  /** External tools in use, e.g. Vercel, Figma, Canva. */
  tools: string[];
  /** Department-specific optional fields, keyed by DEPARTMENT_CONFIG[...].extraFields[].key. */
  extraFields: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFilters {
  search?: string;
  status?: ProjectStatus | 'all';
  department?: Department | 'all';
}

interface PersonInput {
  name: string;
  email: string;
  initials?: string;
  role?: string;
}

export interface CreateProjectInput {
  name: string;
  slug: string;
  description?: string;
  department?: Department;
  projectLead: PersonInput;
  teamMembers?: PersonInput[];
  startDate: string;
  targetDate: string;
  tools?: string[];
  extraFields?: Record<string, string>;
  status?: ProjectStatus;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  department?: Department;
  projectLead?: PersonInput;
  teamMembers?: PersonInput[];
  startDate?: string;
  targetDate?: string;
  tools?: string[];
  extraFields?: Record<string, string>;
  status?: ProjectStatus;
}
