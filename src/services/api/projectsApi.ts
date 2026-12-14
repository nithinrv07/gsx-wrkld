import {
  Project,
  ProjectFilters,
  CreateProjectInput,
  UpdateProjectInput,
} from '@/types';
import { mockStorageAdapter } from './mockAdapter';
import { apiFetch, enc, isLive } from './http';

/**
 * Projects API client layer.
 * Mock mode: mockStorageAdapter (this browser). Live mode: /api/projects (Supabase).
 */
export const projectsApi = {
  async getProjects(filters?: ProjectFilters): Promise<Project[]> {
    if (!isLive()) return mockStorageAdapter.getProjects(filters);
    const q = new URLSearchParams();
    if (filters?.search?.trim()) q.set('search', filters.search.trim());
    if (filters?.status && filters.status !== 'all') q.set('status', filters.status);
    if (filters?.department && filters.department !== 'all') q.set('department', filters.department);
    const qs = q.toString();
    return apiFetch<Project[]>(`/api/projects${qs ? `?${qs}` : ''}`);
  },

  async getProjectBySlug(slug: string): Promise<Project> {
    if (!isLive()) return mockStorageAdapter.getProjectBySlug(slug);
    return apiFetch<Project>(`/api/projects/${enc(slug)}`);
  },

  async getProjectById(id: string): Promise<Project> {
    if (!isLive()) return mockStorageAdapter.getProjectById(id);
    return apiFetch<Project>(`/api/projects/${enc(id)}`);
  },

  async isSlugUnique(slug: string, excludeId?: string): Promise<boolean> {
    if (!isLive()) return mockStorageAdapter.isSlugUnique(slug, excludeId);
    const q = new URLSearchParams({ slug });
    if (excludeId) q.set('excludeId', excludeId);
    return (await apiFetch<{ available: boolean }>(`/api/projects/slug-available?${q}`)).available;
  },

  async createProject(input: CreateProjectInput): Promise<Project> {
    if (!isLive()) return mockStorageAdapter.createProject(input);
    return apiFetch<Project>('/api/projects', { method: 'POST', body: input });
  },

  async updateProject(idOrSlug: string, input: UpdateProjectInput): Promise<Project> {
    if (!isLive()) return mockStorageAdapter.updateProject(idOrSlug, input);
    return apiFetch<Project>(`/api/projects/${enc(idOrSlug)}`, { method: 'PATCH', body: input });
  },
};
