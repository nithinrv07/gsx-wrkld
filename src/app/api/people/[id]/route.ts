import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { setGlobalRole } from '@/server/auth';
import { assertCanChangeRoles } from '@/server/policy';

/** Change a person's global role. Super Admins only. */
export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/people/[id]'>) {
  return handle(async ({ user }) => {
    assertCanChangeRoles(user);
    const { id } = await ctx.params;
    const body = await readJson<{ globalRole: string }>(request);
    return setGlobalRole(id, body.globalRole);
  });
}
