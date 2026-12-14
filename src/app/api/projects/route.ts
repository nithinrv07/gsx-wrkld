import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { createProject, listProjects } from '@/server/repo';
import type { CreateProjectInput, Department, ProjectStatus } from '@/types';
import { assertCanCreateProject } from '@/server/policy';

export async function GET(request: NextRequest) {
  return handle(() => {
    const q = request.nextUrl.searchParams;
    return listProjects({
      search: q.get('search') ?? undefined,
      status: (q.get('status') as ProjectStatus | 'all' | null) ?? undefined,
      department: (q.get('department') as Department | 'all' | null) ?? undefined,
    });
  });
}

export async function POST(request: NextRequest) {
  return handle(async ({ user }) => {
    assertCanCreateProject(user);
    return createProject(await readJson<CreateProjectInput>(request));
  }, 201);
}
