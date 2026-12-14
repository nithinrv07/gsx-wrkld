import type { NextRequest } from 'next/server';
import { handle } from '@/server/http';
import { isSlugAvailable } from '@/server/repo';

export async function GET(request: NextRequest) {
  return handle(async () => {
    const q = request.nextUrl.searchParams;
    return { available: await isSlugAvailable(q.get('slug') ?? '', q.get('excludeId') ?? undefined) };
  });
}
