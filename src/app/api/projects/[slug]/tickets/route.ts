import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { createTicket, listTickets } from '@/server/repo';
import type { CreateTicketInput } from '@/types/ticket';
import { assertCanCreateTicket } from '@/server/policy';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]/tickets'>) {
  return handle(async () => listTickets((await ctx.params).slug));
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/tickets'>) {
  return handle(async ({ user }) => {
    const { slug } = await ctx.params;
    const input = await readJson<CreateTicketInput>(request);
    await assertCanCreateTicket(user, slug, input);
    return createTicket(slug, input);
  }, 201);
}
