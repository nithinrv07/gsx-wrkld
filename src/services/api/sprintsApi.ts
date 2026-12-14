import { Sprint, CreateSprintInput } from '@/types';
import { mockStorageAdapter } from './mockAdapter';
import { apiFetch, enc, isLive } from './http';

/**
 * Sprints API client layer.
 * Mock mode: mockStorageAdapter (this browser). Live mode: /api/projects/{slug}/sprints.
 */
export const sprintsApi = {
  async getSprintsByProject(projectSlugOrId: string): Promise<Sprint[]> {
    if (!isLive()) return mockStorageAdapter.getSprintsByProject(projectSlugOrId);
    return apiFetch<Sprint[]>(`/api/projects/${enc(projectSlugOrId)}/sprints`);
  },

  async createSprint(projectSlugOrId: string, input: CreateSprintInput): Promise<Sprint> {
    if (!isLive()) return mockStorageAdapter.createSprint(projectSlugOrId, input);
    return apiFetch<Sprint>(`/api/projects/${enc(projectSlugOrId)}/sprints`, { method: 'POST', body: input });
  },
};
