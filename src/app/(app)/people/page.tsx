'use client';

// People and roles: Super Admins choose each person's global role.
// Live mode only (mock personas have fixed roles). The server checks the role
// again on every change, so this page only decides what to show.

import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/ui';
import { useMockSession } from '@/features/auth/useMockSession';
import { loadPeople, usePeople } from '@/features/auth/people';
import { apiFetch, enc, HttpApiError, isLive } from '@/services/api/http';
import type { GlobalRole, User } from '@/types/auth-pod';

const ROLES: GlobalRole[] = ['Super Admin', 'Project Lead', 'Pod Lead', 'Contributor'];

const ROLE_HELP: Record<GlobalRole, string> = {
  'Super Admin': 'Creates projects, chooses project leads and roles.',
  'Project Lead': 'Creates pods and chooses pod leads in any project.',
  'Pod Lead': 'Plans sprints. Leads the pods they are made lead of.',
  Contributor: 'Works on tickets. Pod leads are chosen per pod.',
};

export default function PeoplePage() {
  const session = useMockSession();
  const people = usePeople();
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    void loadPeople();
  }, []);

  const me = session.status === 'signed-in' ? session.user : null;
  const allowed = isLive() && me?.globalRole === 'Super Admin';

  const changeRole = async (person: User, role: GlobalRole) => {
    if (role === person.globalRole) return;
    setSaving(person.id);
    setMessage(null);
    try {
      await apiFetch<User>(`/api/people/${enc(person.id)}`, { method: 'PATCH', body: { globalRole: role } });
      await loadPeople();
      setMessage({ kind: 'ok', text: `${person.name} is now ${role}.` });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof HttpApiError ? err.message : 'Could not change the role. Try again.' });
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="People and roles"
        description="Everyone who has signed in with GitHub. New people join as Contributors."
        breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'People and roles' }]}
      />

      {!allowed ? (
        <EmptyState
          icon={Users}
          title="Only Super Admins can manage roles"
          description="Ask a Super Admin if your role needs to change."
        />
      ) : (
        <div className="bg-surface border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
          {message && (
            <p
              role={message.kind === 'error' ? 'alert' : 'status'}
              className={`px-4 py-2.5 text-sm border-b ${
                message.kind === 'error'
                  ? 'bg-rose-50 text-rose-800 border-rose-100'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-100'
              }`}
            >
              {message.text}
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {people.map((person) => (
              <li key={person.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {person.name}
                    {person.id === me?.id && <span className="ml-2 text-xs font-normal text-slate-500">(you)</span>}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {person.githubHandle ? `@${person.githubHandle}` : person.email}
                  </p>
                </div>
                <div className="sm:w-64">
                  <label htmlFor={`role-${person.id}`} className="sr-only">
                    Role for {person.name}
                  </label>
                  <select
                    id={`role-${person.id}`}
                    value={person.globalRole}
                    disabled={saving === person.id}
                    onChange={(e) => void changeRole(person, e.target.value as GlobalRole)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-surface focus:border-[#5851d8] focus:ring-2 focus:ring-[#5851d8]/15 outline-none cursor-pointer disabled:opacity-60"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {saving === person.id ? 'Saving…' : ROLE_HELP[person.globalRole]}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
