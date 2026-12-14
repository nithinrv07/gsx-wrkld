import { handle } from '@/server/http';
import { dashboardData } from '@/server/dashboard';

export async function GET() {
  return handle(() => dashboardData());
}
