// Everyone who can lead or join a project: the people you can sign in as
// (MOCK_USERS, with their real roles and emails) first, then the other people
// who lead sample projects. Roles use the Blueprint names.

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

export const PROJECT_PEOPLE: ProjectPersonOption[] = [
  ...MOCK_USERS.map((u) => ({ name: u.name, email: u.email, initials: initialsOf(u.name), role: u.globalRole })),
  { name: 'Arun K', email: 'arun@gsx.org', initials: 'AK', role: 'Pod Lead' },
  { name: 'Divya R', email: 'divya@gsx.org', initials: 'DR', role: 'Pod Lead' },
  { name: 'Keerthana S', email: 'keerthana@gsx.org', initials: 'KS', role: 'Contributor' },
  { name: 'Edwin A', email: 'edwin@gsx.org', initials: 'EA', role: 'Contributor' },
  { name: 'Naveen M', email: 'naveen@gsx.org', initials: 'NM', role: 'Contributor' },
];

/** Find a person by email (case-insensitive). */
export const findProjectPerson = (email: string) =>
  PROJECT_PEOPLE.find((p) => p.email.toLowerCase() === email.toLowerCase());
