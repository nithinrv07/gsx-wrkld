// Apply the database schema and (optionally) add the sign-in people.
//
//   npm run db:migrate        -> apply supabase/migrations/*.sql
//   npm run db:seed           -> apply migrations, then add the 5 sign-in people
//
// Reads POSTGRES_URL_NON_POOLING (or POSTGRES_URL) from .env.local, which
// `vercel env pull` writes. Safe to re-run: the schema uses IF NOT EXISTS and
// the seed skips rows that already exist (ON CONFLICT DO NOTHING).
//
// There is no sample data: projects, pods and tickets are what people create.

import fs from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';
import { MOCK_USERS } from '@/lib/mocks/pod-auth.mock';

function connectionString(): string {
  const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
  if (!url) {
    throw new Error('No database URL. Run `vercel env pull .env.local --yes` first.');
  }
  return url;
}

async function migrate(sql: postgres.Sql) {
  const dir = path.join(process.cwd(), 'supabase', 'migrations');
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await sql.unsafe(fs.readFileSync(path.join(dir, file), 'utf8'));
    console.log(`applied ${file}`);
  }
}

async function seed(sql: postgres.Sql) {
  // People: the sign-in personas, so each role can be tried until GitHub sign-in exists.
  const people = MOCK_USERS.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    initials: u.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(),
    github_handle: u.githubHandle,
    image: u.image,
    global_role: u.globalRole,
  }));
  await sql`insert into people ${sql(people)} on conflict do nothing`;
  console.log(`people: ${people.length}`);
}

async function main() {
  const withSeed = process.argv.includes('--seed');
  // prepare: false works with both the direct connection and Supabase's pooler.
  const sql = postgres(connectionString(), { prepare: false, max: 1, onnotice: () => {} });
  try {
    await migrate(sql);
    if (withSeed) await seed(sql);
    console.log('done');
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
