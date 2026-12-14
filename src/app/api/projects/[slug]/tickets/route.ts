import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { createTicket, listTickets } from '@/server/repo';
import type { CreateTicketInput } from '@/types/ticket';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]/tickets'>) {
  return handle(async () => listTickets((await ctx.params).slug));
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/tickets'>) {
  return handle(async () => createTicket((await ctx.params).slug, await readJson<CreateTicketInput>(request)), 201);
}
