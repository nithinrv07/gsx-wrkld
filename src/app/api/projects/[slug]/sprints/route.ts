import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { createSprint, listSprints } from '@/server/repo';
import type { CreateSprintInput } from '@/types';
import { assertCanManageSprints } from '@/server/policy';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]/sprints'>) {
  return handle(async () => listSprints((await ctx.params).slug));
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/sprints'>) {
  return handle(async ({ user }) => {
    const { slug } = await ctx.params;
    await assertCanManageSprints(user, slug);
    return createSprint(slug, await readJson<CreateSprintInput>(request));
  }, 201);
}
