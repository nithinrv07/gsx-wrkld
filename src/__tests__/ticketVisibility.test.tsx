// Ticket fixes from the December site check:
// - the detail panel showed "Unassigned" when the assignee wasn't a pod member;
// - B4: a project's ticket table was empty for projects outside the sample data.

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TicketDetailPanel } from '../features/tickets/components/TicketDetailPanel';
import { getTicketPermissions } from '../features/tickets/lib/ticketPermissions';
import { localTicketsSource } from '../services/api/ticketsApi';
import { fetchProjectTickets } from '../lib/dashboard/api';
import type { Ticket } from '../types/ticket';
import type { Viewer } from '../types/dashboard';
import { loadSampleData } from '../test/sampleData';

const ticket: Ticket = {
  key: 'WRK-131',
  projectSlug: 'wrkld-core',
  podId: 'pod-be',
  title: 'Auth service token endpoint returns 500',
  description: 'Login flow cannot be completed.',
  type: 'blocker_flag',
  status: 'in_progress',
  assigneeId: 'usr-1', // Nithin R V, not a member of this pod
  sprintId: null,
  createdAt: '2026-11-07T04:15:00Z',
  updatedAt: '2026-11-07T04:15:00Z',
};

function renderPanel(onSave = vi.fn()) {
  render(
    <TicketDetailPanel
      ticket={ticket}
      permissions={getTicketPermissions({ globalRole: 'Super Admin' }, 'pod-be')}
      members={[{ userId: 'usr-3', name: 'Nithyasri R' }]}
      sprints={[]}
      assigneeName="Nithin R V"
      podLeadName={null}
      saving={false}
      serverError={null}
      blockers={[]}
      linkable={[]}
      podTypeOf={() => ''}
      linkBusy={false}
      onSave={onSave}
      onMove={() => {}}
      onApprove={() => {}}
      onLink={() => {}}
      onUnlink={() => {}}
      onClose={() => {}}
    />
  );
  return onSave;
}

describe('TicketDetailPanel: assignee outside the pod', () => {
  it('shows the real assignee instead of "Unassigned"', () => {
    renderPanel();
    const select = screen.getByLabelText('Assignee') as HTMLSelectElement;
    expect(select.value).toBe('usr-1');
    expect(select.selectedOptions[0].textContent).toBe('Nithin R V (not in this pod)');
  });

  it('keeps the assignee when saving other changes', () => {
    const onSave = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ assigneeId: 'usr-1' }));
  });

  it('still lists pod members and Unassigned', () => {
    renderPanel();
    const labels = [...(screen.getByLabelText('Assignee') as HTMLSelectElement).options].map((o) => o.textContent);
    expect(labels).toEqual(['Unassigned', 'Nithin R V (not in this pod)', 'Nithyasri R']);
  });
});

describe('fetchProjectTickets: every existing project (B4)', () => {
  const superAdmin: Viewer = { id: 'usr-1', role: 'Super Admin' };

  beforeEach(() => {
    loadSampleData();
    window.localStorage.removeItem('wrkld_local_tickets');
  });

  it('lists a ticket created on a project that had no tickets', async () => {
    const created = await localTicketsSource.createTicket('kanban-sync', {
      podId: 'pod-fe',
      title: 'Sync handshake',
      description: '',
      type: 'story_domain_task',
      assigneeId: null,
      sprintId: null,
    });
    const tickets = await fetchProjectTickets('kanban-sync', superAdmin);
    expect(tickets.map((t) => t.key)).toContain(created.key);
  });

  it('returns nothing for a project that does not exist', async () => {
    expect(await fetchProjectTickets('no-such-project', superAdmin)).toEqual([]);
  });
});
