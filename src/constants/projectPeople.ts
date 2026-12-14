// Everyone who can lead or join a project: the people you can sign in as
// (MOCK_USERS, with their real roles and emails). Roles use the Blueprint names.
// When GitHub sign-in lands this becomes the list of people in the workspace.

import { MOCK_USERS } from '@/lib/mocks/pod-auth.mock';

export interface ProjectPersonOption {
  name: string;
  email: string;
  initials: string;
  role: string;
}

const initialsOf = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const PROJECT_PEOPLE: ProjectPersonOption[] = MOCK_USERS.map((u) => ({
  name: u.name,
  email: u.email,
  initials: initialsOf(u.name),
  role: u.globalRole,
}));

/** Find a person by email (case-insensitive). */
export const findProjectPerson = (email: string) =>
  PROJECT_PEOPLE.find((p) => p.email.toLowerCase() === email.toLowerCase());
