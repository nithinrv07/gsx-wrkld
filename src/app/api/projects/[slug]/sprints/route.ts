import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { createSprint, listSprints } from '@/server/repo';
import type { CreateSprintInput } from '@/types';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]/sprints'>) {
  return handle(async () => listSprints((await ctx.params).slug));
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/sprints'>) {
  return handle(async () => createSprint((await ctx.params).slug, await readJson<CreateSprintInput>(request)), 201);
}
