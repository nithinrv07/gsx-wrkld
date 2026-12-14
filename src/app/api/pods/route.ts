import { handle } from '@/server/http';
import { listAllPods } from '@/server/repo';

export async function GET() {
  return handle(() => listAllPods());
}
