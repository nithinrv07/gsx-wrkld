'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePeople } from '@/features/auth/people';
import { PodMember, PodRole } from '@/types/auth-pod';
import { X, UserPlus } from 'lucide-react';

let memberIdCounter = 0;
const createMockId = (prefix: string) => `${prefix}-${Date.now()}-${++memberIdCounter}`;

interface AddMemberDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onAddMember: (newMember: PodMember) => void;
  existingEmails: string[];
  /** Only Project Lead and Super Admin may make someone Pod Lead. */
  canAssignLead?: boolean;
  /** The project's team (lead + members); offered as one-click picks. */
  projectTeam?: { name: string; email: string }[];
}

export const AddMemberDialog: React.FC<AddMemberDialogProps> = ({
  isOpen,
  onClose,
  onAddMember,
  existingEmails,
  canAssignLead = false,
  projectTeam = [],
}) => {
  const people = usePeople();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState('');

  const closeDialog = useCallback(() => {
    setName('');
    setEmail('');
    setRole('');
    setError('');
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDialog();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeDialog]);

  if (!isOpen) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanRole = role.trim();

    if (!cleanName || !cleanEmail || !cleanRole) {
      setError('Enter a name, email, and role.');
      return;
    }

    const assignedRole: PodRole =
      cleanRole.toLowerCase() === 'pod lead' ? 'Pod Lead' : cleanRole;
    if (assignedRole === 'Pod Lead' && !canAssignLead) {
      setError('Only Project Leads and Super Admins can assign the Pod Lead role.');
      return;
    }
    if (existingEmails.some((existingEmail) => existingEmail.trim().toLowerCase() === cleanEmail.toLowerCase())) {
      setError('This email is already a member of this pod.');
      return;
    }

    const knownUser = people.find((user) => user.email.toLowerCase() === cleanEmail.toLowerCase());
    const newMember: PodMember = {
      id: createMockId('mem'),
      userId: knownUser?.id ?? createMockId('usr'),
      name: cleanName,
      email: cleanEmail,
      githubHandle: knownUser?.githubHandle ?? '',
      avatarUrl: knownUser?.image ?? '',
      roleInPod: assignedRole,
      joinedDate: new Date().toISOString().split('T')[0],
    };

    onAddMember(newMember);
    closeDialog();
  };

  const inputClassName =
    'w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-sm text-slate-900 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-[#5851d8]';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 backdrop-blur-xs p-4 [&>*:last-child]:my-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-member-title"
        className="bg-surface border border-slate-200/90 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5 text-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-accent">
            <UserPlus className="w-5 h-5" />
            <h3 id="add-member-title" className="font-bold text-slate-900 text-lg">
              Add Member to Pod
            </h3>
          </div>
          <button
            type="button"
            onClick={closeDialog}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {(() => {
            const picks = projectTeam.filter(
              (p) => !existingEmails.some((e) => e.trim().toLowerCase() === p.email.toLowerCase())
            );
            if (picks.length === 0) return null;
            return (
              <div>
                <p id="add-member-team-label" className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                  From this project&apos;s team
                </p>
                <ul aria-labelledby="add-member-team-label" className="flex flex-wrap gap-1.5">
                  {picks.map((p) => {
                    const selected = email.trim().toLowerCase() === p.email.toLowerCase();
                    return (
                      <li key={p.email}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setName(p.name);
                            setEmail(p.email);
                            setError('');
                          }}
                          className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                            selected
                              ? 'bg-[#5851d8] border-[#5851d8] text-white'
                              : 'bg-surface border-slate-200 text-slate-700 hover:border-[#5851d8]/50'
                          }`}
                        >
                          {p.name}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-1.5 text-[11px] text-slate-400">Pick someone, or type a name and email below.</p>
              </div>
            );
          })()}
          <div>
            <label
              htmlFor="add-member-name"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2"
            >
              Name
            </label>
            <input
              id="add-member-name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClassName}
            />
          </div>

          <div>
            <label
              htmlFor="add-member-email"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2"
            >
              Email
            </label>
            <input
              id="add-member-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClassName}
            />
          </div>

          <div>
            <label
              htmlFor="add-member-role"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2"
            >
              Role
            </label>
            <input
              id="add-member-role"
              type="text"
              required
              placeholder="Enter a role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              aria-describedby={error ? 'add-member-error' : undefined}
              className={inputClassName}
            />
            <p className="mt-1 text-xs text-slate-500">
              Enter any role name.
            </p>
          </div>

          {error && (
            <p id="add-member-error" role="alert" className="text-sm text-rose-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={closeDialog}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm bg-[#5851d8] hover:bg-[#4a43c4] text-white font-medium transition-colors shadow-xs"
            >
              Add Member
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
