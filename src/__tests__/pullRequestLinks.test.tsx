// The ticket panel's "Pull requests" section.

import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PullRequestLinks } from '../features/tickets/components/PullRequestLinks';
import type { TicketPullRequest } from '../types/ticket';

const pr = (over: Partial<TicketPullRequest> = {}): TicketPullRequest => ({
  repo: 'nithinrv07/gsx-wrkld', number: 42, title: 'PHO-12 Fix login', url: 'https://github.com/nithinrv07/gsx-wrkld/pull/42',
  author: 'nithinrv07', state: 'open', updatedAt: '2026-12-14T10:00:00Z', ...over,
});

describe('PullRequestLinks', () => {
  it('explains how to link a PR when there is none', () => {
    render(<PullRequestLinks ticketKey="PHO-12" pullRequests={[]} awaitingApproval />);
    expect(screen.getByText(/None yet/)).toHaveTextContent("Put PHO-12 in a pull request's title or branch name");
  });

  it('lists each PR with its state and a link to GitHub', () => {
    render(<PullRequestLinks ticketKey="PHO-12" pullRequests={[pr(), pr({ number: 43, state: 'draft', title: 'PHO-12 wip' })]} awaitingApproval />);
    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAttribute('href', 'https://github.com/nithinrv07/gsx-wrkld/pull/42');
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[0]).toHaveTextContent('nithinrv07/gsx-wrkld#42 · @nithinrv07');
    expect(links[0]).toHaveTextContent('Open');
    expect(links[1]).toHaveTextContent('Draft');
    expect(screen.queryByText(/Pod Lead approves/)).not.toBeInTheDocument();
  });

  it('reminds that the Pod Lead approves a merged PR, until it is approved', () => {
    const { rerender } = render(<PullRequestLinks ticketKey="PHO-12" pullRequests={[pr({ state: 'merged' })]} awaitingApproval />);
    expect(screen.getByText(/Pod Lead approves it here/)).toBeInTheDocument();
    rerender(<PullRequestLinks ticketKey="PHO-12" pullRequests={[pr({ state: 'merged' })]} awaitingApproval={false} />);
    expect(screen.queryByText(/Pod Lead approves it here/)).not.toBeInTheDocument();
  });
});
