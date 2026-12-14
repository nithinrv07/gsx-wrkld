// Project progress must only show pods the project really has (site check B1):
// a project must never get made-up pods at 0% that link to a "Pod not found" page.

import { beforeEach, describe, expect, it } from 'vitest';
import { fetchProjectAnalytics } from '../api';
import { podsApi } from '@/services/api/podsApi';
import { loadSampleData } from '@/test/sampleData';
import type { Viewer } from '@/types/dashboard';

const superAdmin: Viewer = { id: 'usr-1', role: 'Super Admin' };

// Sample workspace: Kanban Sync is the one project with no pods.
beforeEach(() => loadSampleData());

describe('fetchProjectAnalytics: pods', () => {
  it('lists no pods for a project that has none (Kanban Sync)', async () => {
    const analytics = await fetchProjectAnalytics('kanban-sync', superAdmin);
    expect(analytics.name).toBe('Real-time Kanban Sync');
    expect(analytics.pods).toEqual([]);
  });

  it('lists exactly the pods that were created, with their lead', async () => {
    await podsApi.createPod('kanban-sync', { name: 'Sync Frontend', type: 'FE', leadId: 'usr-4' });

    const analytics = await fetchProjectAnalytics('kanban-sync', superAdmin);
    expect(analytics.pods.map((p) => p.pod)).toEqual(['FE']);
    expect(analytics.pods[0].lead).toMatchObject({ id: 'usr-4', name: 'Megha I', initials: 'MI' });
  });

  it('every pod it lists opens an existing pod page', async () => {
    for (const slug of ['kanban-sync', 'wrkld-core', 'telemetry-engine', 'mobile-pwa', 'design-system-v2', 'auth-security']) {
      const analytics = await fetchProjectAnalytics(slug, superAdmin);
      for (const p of analytics.pods) {
        expect(await podsApi.getPod(slug, `pod-${p.pod.toLowerCase()}`), `${slug}/${p.pod}`).not.toBeNull();
      }
    }
  }, 15000); // six projects, each with the mock's simulated network delay
});
