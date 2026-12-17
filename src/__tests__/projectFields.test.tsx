// Projects section: core fields, five statuses, tools and optional fields.

import React, { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  COMMON_TOOLS,
  PROJECT_EXTRA_FIELDS,
  PROJECT_STATUSES,
  TOOL_PRESETS,
  normalizeProjectStatus,
} from '../constants/projectConfig';
import { mockStorageAdapter, normalizeProject, validateProjectDates } from '../services/api/mockAdapter';
import { createProjectSchema } from '../components/projects/CreateProjectModal';
import { ProjectExtraFields, type ProjectExtraFieldsValue } from '../components/projects/ProjectExtraFields';
import type { Project } from '../types';
import { loadSampleData } from '../test/sampleData';

const uniq = (p: string) => `${p}-${Date.now()}-${Math.round(Math.random() * 1e6)}`;

describe('statuses', () => {
  it('are exactly Planning, Active, On Hold, Completed, Cancelled', () => {
    expect([...PROJECT_STATUSES]).toEqual(['planning', 'active', 'on-hold', 'completed', 'cancelled']);
  });

  it('convert old statuses', () => {
    expect(normalizeProjectStatus('in-progress')).toBe('active');
    expect(normalizeProjectStatus('on-track')).toBe('active');
    expect(normalizeProjectStatus('blocked')).toBe('on-hold');
    expect(normalizeProjectStatus('cancelled')).toBe('cancelled');
    expect(normalizeProjectStatus(undefined)).toBe('planning');
  });
});

describe('older saved projects', () => {
  it('get sensible defaults for the new fields', () => {
    const old = {
      id: 'prj-old',
      name: 'Old Project',
      slug: 'old-project',
      status: 'blocked',
      projectLead: { name: 'Shwetha V', email: 'shwetha@gsx.org', initials: 'SV' },
      targetDate: '2026-12-31',
      createdAt: '2026-08-01T09:00:00Z',
      updatedAt: '2026-08-01T09:00:00Z',
    } as unknown as Project;
    const p = normalizeProject(old);
    expect(p).toMatchObject({
      status: 'on-hold',
      startDate: '2026-08-01',
      teamMembers: [],
      tools: [],
      extraFields: {},
    });
  });
});

describe('tools and optional fields (one list for every project)', () => {
  it('offers tools for tech and non-tech teams, common ones first, no duplicates', () => {
    expect(TOOL_PRESETS.slice(0, COMMON_TOOLS.length)).toEqual(COMMON_TOOLS);
    expect(TOOL_PRESETS).toEqual(expect.arrayContaining(['DaVinci Resolve', 'HubSpot', 'Docker']));
    expect(new Set(TOOL_PRESETS.map((t) => t.toLowerCase())).size).toBe(TOOL_PRESETS.length);
  });

  it('has every optional field once', () => {
    const keys = PROJECT_EXTRA_FIELDS.map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(['repositoryUrl', 'publishingPlatform', 'budget']));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('creating and editing projects', () => {
  const lead = { name: 'Shwetha V', email: 'shwetha@gsx.org' };

  it('saves the new fields and cleans them up', async () => {
    const slug = uniq('feature-test');
    const p = await mockStorageAdapter.createProject({
      name: 'Brand Refresh',
      slug,
      projectLead: lead,
      teamMembers: [
        { name: 'Megha I', email: 'megha@gsx.org' },
        { name: 'Megha I', email: 'MEGHA@gsx.org' }, // duplicate
        { name: 'Shwetha V', email: 'shwetha@gsx.org' }, // the lead
      ],
      startDate: '2026-12-01',
      targetDate: '2027-01-15',
      tools: ['Figma', ' figma ', 'Canva', ''],
      extraFields: { designFileUrl: 'https://figma.com/file/x', repositoryUrl: ' https://github.com/x ', unknownField: 'x', budget: '' },
      status: 'active',
    });
    expect(p.teamMembers.map((m) => m.email)).toEqual(['megha@gsx.org']);
    expect(p.tools).toEqual(['Figma', 'Canva']);
    // Known fields are kept and trimmed; unknown and empty ones are dropped.
    expect(p.extraFields).toEqual({ designFileUrl: 'https://figma.com/file/x', repositoryUrl: 'https://github.com/x' });
    expect(p.startDate).toBe('2026-12-01');
  });

  it('refuses an end date before the start date', async () => {
    expect(validateProjectDates('2026-12-10', '2026-12-01')).toMatch(/before the start/);
    expect(validateProjectDates('2026-12-01', '2026-12-01')).toBeNull();
    await expect(
      mockStorageAdapter.createProject({ name: 'Bad Dates', slug: uniq('bad'), projectLead: lead, startDate: '2026-12-10', targetDate: '2026-12-01' })
    ).rejects.toThrow(/before the start/);
  });

  it('finds projects by tool or team member', async () => {
    loadSampleData();
    expect((await mockStorageAdapter.getProjects({ search: 'cloudflare' })).map((p) => p.slug)).toContain('kanban-sync');
    expect((await mockStorageAdapter.getProjects({ search: 'Keerthana' })).map((p) => p.slug)).toContain('design-system-v2');
  });
});

describe('New Project form rules', () => {
  const base = { name: 'Valid Name', slug: 'valid-name', status: 'planning' as const, projectLeadIndex: 0 };

  it('needs a start date and an end date that is not before it', () => {
    expect(createProjectSchema.safeParse({ ...base, startDate: '2026-12-01', targetDate: '2026-12-31' }).success).toBe(true);
    expect(createProjectSchema.safeParse({ ...base, startDate: '', targetDate: '2026-12-31' }).success).toBe(false);
    const bad = createProjectSchema.safeParse({ ...base, startDate: '2026-12-31', targetDate: '2026-12-01' });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.error.issues[0].path).toEqual(['targetDate']);
  });

  it('accepts all five statuses and rejects old ones', () => {
    for (const status of PROJECT_STATUSES) {
      expect(createProjectSchema.safeParse({ ...base, status, startDate: '2026-12-01', targetDate: '2026-12-31' }).success).toBe(true);
    }
    expect(createProjectSchema.safeParse({ ...base, status: 'blocked', startDate: '2026-12-01', targetDate: '2026-12-31' }).success).toBe(false);
  });
});

function Harness({ initial }: { initial: ProjectExtraFieldsValue }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <ProjectExtraFields value={value} onChange={setValue} leadEmail="shwetha@gsx.org" idPrefix="t" />
      <output data-testid="state">{JSON.stringify(value)}</output>
    </>
  );
}

describe('Team, tools and more details inputs', () => {
  const start: ProjectExtraFieldsValue = { teamEmails: [], tools: [], extraFields: {} };
  const state = () => JSON.parse(screen.getByTestId('state').textContent || '{}') as ProjectExtraFieldsValue;

  it('has no department picker; shows common tools first and the rest on request', () => {
    render(<Harness initial={start} />);
    expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Vercel/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /DaVinci Resolve/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show all tools/ }));
    expect(screen.getByRole('button', { name: /DaVinci Resolve/ })).toBeInTheDocument();
    // Every optional field is in "More details".
    expect(screen.getByLabelText('Repository link')).toBeInTheDocument();
    expect(screen.getByLabelText('Publishing platform')).toBeInTheDocument();
  });

  it('keeps a picked tool visible after "Show fewer tools"', () => {
    render(<Harness initial={start} />);
    fireEvent.click(screen.getByRole('button', { name: /Show all tools/ }));
    fireEvent.click(screen.getByRole('button', { name: /DaVinci Resolve/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Show fewer tools' }));
    expect(screen.getByRole('button', { name: /DaVinci Resolve/ })).toHaveAttribute('aria-pressed', 'true');
    expect(state().tools).toEqual(['DaVinci Resolve']);
  });

  it('toggles a preset tool and adds a custom one', () => {
    render(<Harness initial={start} />);
    const vercel = screen.getByRole('button', { name: /Vercel/ });
    fireEvent.click(vercel);
    expect(vercel).toHaveAttribute('aria-pressed', 'true');
    expect(state().tools).toEqual(['Vercel']);

    const input = screen.getByLabelText('Add another tool');
    fireEvent.change(input, { target: { value: 'Jira' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(state().tools).toEqual(['Vercel', 'Jira']);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Jira' }));
    expect(state().tools).toEqual(['Vercel']);
  });

  it('completes a link typed without https:// when leaving the field', () => {
    render(<Harness initial={start} />);
    fireEvent.click(screen.getByText('More details'));
    const repo = screen.getByLabelText('Repository link');
    fireEvent.change(repo, { target: { value: 'github.com/acme/app' } });
    fireEvent.blur(repo);
    expect(state().extraFields.repositoryUrl).toBe('https://github.com/acme/app');

    // Text fields and full links are left alone.
    fireEvent.change(repo, { target: { value: 'http://github.com/acme/app' } });
    fireEvent.blur(repo);
    expect(state().extraFields.repositoryUrl).toBe('http://github.com/acme/app');
    const budget = screen.getByLabelText('Budget');
    fireEvent.change(budget, { target: { value: '500' } });
    fireEvent.blur(budget);
    expect(state().extraFields.budget).toBe('500');
  });

  it('adds and removes team members, never offering the lead', () => {
    render(<Harness initial={start} />);
    const picker = screen.getByLabelText(/Team Members/) as HTMLSelectElement;
    const options = [...picker.options].map((o) => o.value);
    expect(options).not.toContain('shwetha@gsx.org');

    fireEvent.change(picker, { target: { value: 'megha@gsx.org' } });
    const team = screen.getByRole('list', { name: 'Team members' });
    expect(within(team).getByText('Megha I')).toBeInTheDocument();
    expect([...picker.options].map((o) => o.value)).not.toContain('megha@gsx.org');

    fireEvent.click(screen.getByRole('button', { name: 'Remove Megha I from the team' }));
    expect(state().teamEmails).toEqual([]);
  });
});
