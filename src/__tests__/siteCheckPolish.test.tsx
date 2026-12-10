// Remaining fixes from the December site check: B6, B7, P3.

import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { podsApi, POD_MEMBERS_STORAGE_KEY } from '../services/api/podsApi';
import { AVAILABLE_PROJECT_LEADS } from '../components/projects/CreateProjectModal';
import { INITIAL_PROJECTS } from '../services/fixtures/projects';
import { MOCK_USERS } from '../lib/mocks/pod-auth.mock';
import { RollUpProgress } from '../components/analytics/RollUpProgress';
import type { PodMember } from '../types/auth-pod';

const member = (userId: string, name: string, roleInPod: string): PodMember => ({
  id: `mem-${userId}`,
  userId,
  name,
  email: `${name.split(' ')[0].toLowerCase()}@gsx.org`,
  githubHandle: name.toLowerCase().replace(/\s+/g, '_'),
  avatarUrl: '',
  roleInPod,
  joinedDate: '2026-12-10',
});

describe('B7: pod member edits are saved', () => {
  beforeEach(() => window.localStorage.removeItem(POD_MEMBERS_STORAGE_KEY));

  it('keeps a removed member removed after a "reload"', async () => {
    const before = await podsApi.getPod('wrkld-core', 'pod-fe');
    expect(before?.members.map((m) => m.name)).toContain('Manya');

    const remaining = before!.members.filter((m) => m.name !== 'Manya');
    await podsApi.saveMembers('wrkld-core', 'pod-fe', remaining);

    // A fresh read stands in for a page reload: it comes from storage.
    const after = await podsApi.getPod('wrkld-core', 'pod-fe');
    expect(after?.members.map((m) => m.name)).not.toContain('Manya');
    expect(after?.memberCount).toBe(remaining.length);
  });

  it('updates the pod lead from the saved roles', async () => {
    await podsApi.saveMembers('wrkld-core', 'pod-be', [member('usr-4', 'Megha I', 'Pod Lead')]);
    const pod = await podsApi.getPod('wrkld-core', 'pod-be');
    expect(pod).toMatchObject({ leadId: 'usr-4', leadName: 'Megha I', memberCount: 1 });
    // The project's pod list sees the same lead.
    const listed = (await podsApi.listPods('wrkld-core')).find((p) => p.id === 'pod-be');
    expect(listed?.leadName).toBe('Megha I');
  });

  it('refuses two Pod Leads in one pod', async () => {
    await expect(
      podsApi.saveMembers('wrkld-core', 'pod-be', [member('usr-4', 'Megha I', 'Pod Lead'), member('usr-5', 'Manya', 'Pod Lead')])
    ).rejects.toThrow('only one Pod Lead');
  });

  it('does not change other projects\' pods with the same id', async () => {
    await podsApi.saveMembers('wrkld-core', 'pod-be', []);
    const other = await podsApi.getPod('telemetry-engine', 'pod-be');
    expect(other?.memberCount).toBeGreaterThan(0);
  });
});

describe('B6: one list of people for project leads', () => {
  it('offers every person you can sign in as, with their real email and role', () => {
    for (const u of MOCK_USERS) {
      expect(AVAILABLE_PROJECT_LEADS).toContainEqual(expect.objectContaining({ name: u.name, email: u.email, role: u.globalRole }));
    }
  });

  it('uses only Blueprint roles and no old @wrkld.io addresses', () => {
    const roles = new Set(['Super Admin', 'Project Lead', 'Pod Lead', 'Contributor']);
    for (const lead of AVAILABLE_PROJECT_LEADS) {
      expect(roles.has(lead.role), lead.role).toBe(true);
      expect(lead.email).not.toMatch(/@wrkld\.io$/);
    }
  });

  it('finds every sample project\'s lead in the list by email', () => {
    for (const p of INITIAL_PROJECTS) {
      expect(AVAILABLE_PROJECT_LEADS.some((l) => l.email === p.projectLead.email), p.slug).toBe(true);
    }
  });
});

describe('P3: ticket count wording', () => {
  const counts = (n: number) => ({
    backlog: 0,
    todo: 0,
    'in-progress': n,
    'pr-review': 0,
    'pod-lead-approved': 0,
    'ready-for-integration': 0,
    'integration-verified': 0,
    done: 0,
  });

  it('says "1 ticket" for one and "2 tickets" for two', () => {
    const { rerender } = render(<RollUpProgress progress={0} statusCounts={counts(1)} />);
    expect(screen.getByText('1 ticket')).toBeInTheDocument();
    rerender(<RollUpProgress progress={0} statusCounts={counts(2)} />);
    expect(screen.getByText('2 tickets')).toBeInTheDocument();
  });
});
