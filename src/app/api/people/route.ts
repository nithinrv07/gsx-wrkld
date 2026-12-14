import { handle } from '@/server/http';
import { listPeople } from '@/server/auth';

/** Everyone in the workspace, for people pickers. */
export async function GET() {
  return handle(() => listPeople());
}
