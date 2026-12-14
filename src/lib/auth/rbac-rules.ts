// Pure role checks, shared by the screens (rbac.tsx) and the server (server/policy.ts).

export function isSuperAdmin(role?: string): boolean {
  if (!role) return false;
  return role.trim().toLowerCase() === 'super admin';
}

export function checkCanCreateProject(user?: { role?: string } | null): boolean {
  if (!user || !user.role) return false;
  return isSuperAdmin(user.role);
}

/** Super Admins can edit any project; a project's lead can edit their own. Same rule as the server. */
export function checkCanEditProject(
  user?: { role?: string; email?: string } | null,
  projectLeadEmail?: string
): boolean {
  if (!user || !user.role) return false;
  if (isSuperAdmin(user.role)) return true;
  return !!projectLeadEmail && !!user.email && projectLeadEmail.toLowerCase() === user.email.toLowerCase();
}

export function checkCanCreateSprint(user?: { role?: string } | null): boolean {
  if (!user || !user.role) return false;
  if (isSuperAdmin(user.role)) return true;
  const normalized = user.role.trim().toLowerCase();
  return normalized === 'frontend lead' || normalized === 'project lead' || normalized === 'pod lead';
}
