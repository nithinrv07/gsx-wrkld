// The app used to copy sample data into each visitor's browser. The one-time
// cleanup must remove exactly that, and keep everything people created.

import { describe, expect, it } from 'vitest';
import { purgeSampleData, SAMPLE_PURGED_KEY } from '@/services/api/samplePurge';
import { SAMPLE_DATA } from '@/test/sampleData';
import { mockStorageAdapter } from '@/services/api/mockAdapter';
import { getUnifiedDashboardTickets } from '@/features/tickets/lib/ticketAdapter';
import { podsApi } from '@/services/api/podsApi';

const read = (key: string) => JSON.parse(window.localStorage.getItem(key) ?? 'null');

/** An old visitor: sample data plus one project, sprint, pod and ticket of their own. */
function oldBrowser() {
  const s = window.localStorage;
  const mine = { ...SAMPLE_DATA.wrkld_mock_projects[0], id: 'prj-9001', slug: 'my-launch', name: 'My Launch' };
  s.setItem('wrkld_mock_projects', JSON.stringify([...SAMPLE_DATA.wrkld_mock_projects, mine]));
  s.setItem(
    'wrkld_mock_sprints',
    JSON.stringify([...SAMPLE_DATA.wrkld_mock_sprints, { ...SAMPLE_DATA.wrkld_mock_sprints[0], id: 'sp-9001', projectId: 'my-launch' }])
  );
  s.setItem(
    'wrkld_mock_pods',
    JSON.stringify([...SAMPLE_DATA.wrkld_mock_pods, { ...SAMPLE_DATA.wrkld_mock_pods[0], projectSlug: 'my-launch' }])
  );
  const sampleTickets = SAMPLE_DATA.wrkld_local_tickets[0];
  s.setItem(
    'wrkld_local_tickets',
    JSON.stringify([
      ...SAMPLE_DATA.wrkld_local_tickets,
      { ...sampleTickets, projectSlug: 'my-launch', ticketKeyPrefix: 'MYL', tickets: [{ ...sampleTickets.tickets[0], key: 'MYL-1', projectSlug: 'my-launch' }] },
    ])
  );
  s.setItem('wrkld_mock_pod_members', JSON.stringify({ 'wrkld/pod-fe': [], 'my-launch/pod-fe': [] }));
}

describe('purgeSampleData', () => {
  it('removes the old sample records and keeps what people created', () => {
    oldBrowser();
    purgeSampleData();

    expect(read('wrkld_mock_projects').map((p: { slug: string }) => p.slug)).toEqual(['my-launch']);
    expect(read('wrkld_mock_sprints').map((s: { id: string }) => s.id)).toEqual(['sp-9001']);
    expect(read('wrkld_mock_pods').map((p: { projectSlug: string }) => p.projectSlug)).toEqual(['my-launch']);
    expect(read('wrkld_local_tickets').map((p: { projectSlug: string }) => p.projectSlug)).toEqual(['my-launch']);
    expect(Object.keys(read('wrkld_mock_pod_members'))).toEqual(['my-launch/pod-fe']);
    expect(window.localStorage.getItem(SAMPLE_PURGED_KEY)).toBe('1');
  });

  it('runs before the app reads saved data', async () => {
    oldBrowser();
    expect((await mockStorageAdapter.getProjects()).map((p) => p.slug)).toEqual(['my-launch']);
    expect(getUnifiedDashboardTickets().map((t) => t.key)).toEqual(['MYL-1']);
    expect((await podsApi.listAllPods()).map((p) => p.projectSlug)).toEqual(['my-launch']);
  });

  it('runs only once, so a project created later with a free slug is never touched', () => {
    window.localStorage.setItem(SAMPLE_PURGED_KEY, '1');
    window.localStorage.setItem('wrkld_mock_projects', JSON.stringify(SAMPLE_DATA.wrkld_mock_projects));
    purgeSampleData();
    expect(read('wrkld_mock_projects')).toHaveLength(SAMPLE_DATA.wrkld_mock_projects.length);
  });

  it('does nothing in a new browser', () => {
    purgeSampleData();
    expect(window.localStorage.getItem('wrkld_mock_projects')).toBeNull();
    expect(window.localStorage.getItem(SAMPLE_PURGED_KEY)).toBe('1');
  });
});
