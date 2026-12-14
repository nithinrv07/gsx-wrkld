import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { getProject, updateProject } from '@/server/repo';
import type { UpdateProjectInput } from '@/types';
import { assertCanUpdateProject } from '@/server/policy';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]'>) {
  return handle(async () => getProject((await ctx.params).slug));
}

export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]'>) {
  return handle(async ({ user }) => {
    const { slug } = await ctx.params;
    const input = await readJson<UpdateProjectInput>(request);
    await assertCanUpdateProject(user, slug, input);
    return updateProject(slug, input);
  });
}
