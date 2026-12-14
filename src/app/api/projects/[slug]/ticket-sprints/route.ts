import type { NextRequest } from 'next/server';
import { handle } from '@/server/http';
import { listTicketSprints } from '@/server/repo';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]/ticket-sprints'>) {
  return handle(async () => listTicketSprints((await ctx.params).slug));
}
