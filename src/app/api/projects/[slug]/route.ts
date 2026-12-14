import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { getProject, updateProject } from '@/server/repo';
import type { UpdateProjectInput } from '@/types';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]'>) {
  return handle(async () => getProject((await ctx.params).slug));
}

export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]'>) {
  return handle(async () => updateProject((await ctx.params).slug, await readJson<UpdateProjectInput>(request)));
}
