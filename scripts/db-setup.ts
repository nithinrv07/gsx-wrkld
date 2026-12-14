// Apply the database schema and (optionally) load the sample data.
//
//   npm run db:migrate        -> apply supabase/migrations/*.sql
//   npm run db:seed           -> apply migrations, then insert sample data
//
// Reads POSTGRES_URL_NON_POOLING (or POSTGRES_URL) from .env.local, which
// `vercel env pull` writes. Safe to re-run: the schema uses IF NOT EXISTS and
// the seed skips rows that already exist (ON CONFLICT DO NOTHING).
//
// The seed is built from the same fixtures the frontend uses in mock mode, so
// the live app starts out with identical data.

import fs from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';
import { MOCK_USERS } from '@/lib/mocks/pod-auth.mock';
import { PEOPLE, TICKETS } from '@/mocks/dashboard-data';
import { PROJECT_PEOPLE } from '@/constants/projectPeople';
import { INITIAL_PROJECTS } from '@/services/fixtures/projects';
import { INITIAL_SPRINTS } from '@/services/fixtures/sprints';
import { podsApi } from '@/services/api/podsApi';
import { KNOWN_PREFIXES, seedKanbanProjectsFromDashboard } from '@/features/tickets/lib/ticketAdapter';

/** The dashboard sample data calls the main project "wrkld"; the database uses its real slug. */
const canonicalSlug = (slug: string) => (slug === 'wrkld' ? 'wrkld-core' : slug);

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
  // People: the sign-in personas, then the other sample project leads.
  const people = [
    ...MOCK_USERS.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      initials: u.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(),
      github_handle: u.githubHandle,
      image: u.image,
      global_role: u.globalRole,
    })),
    ...PROJECT_PEOPLE.filter((p) => !MOCK_USERS.some((u) => u.email === p.email)).map((p) => ({
      id: Object.values(PEOPLE).find((x) => x.name === p.name)?.id ?? `u-${p.email.split('@')[0]}`,
      name: p.name,
      email: p.email,
      initials: p.initials,
      github_handle: '',
      image: '',
      global_role: p.role,
    })),
    { id: 'u-priya', name: 'Priya M', email: 'priya@gsx.org', initials: 'PM', github_handle: '', image: '', global_role: 'Contributor' },
  ];
  await sql`insert into people ${sql(people)} on conflict do nothing`;
  console.log(`people: ${people.length}`);

  const projects = INITIAL_PROJECTS.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description ?? null,
    status: p.status,
    department: p.department,
    project_lead: p.projectLead,
    team_members: p.teamMembers,
    start_date: p.startDate,
    end_date: p.targetDate,
    tools: p.tools,
    extra_fields: p.extraFields,
    ticket_prefix: KNOWN_PREFIXES[p.slug] ?? p.slug.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase(),
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  }));
  await sql`insert into projects ${sql(projects as never)} on conflict do nothing`;
  console.log(`projects: ${projects.length}`);

  const idBySlug = new Map(INITIAL_PROJECTS.map((p) => [p.slug, p.id]));
  const sprints = INITIAL_SPRINTS.map((s) => ({
    id: s.id,
    project_id: idBySlug.get(s.projectId) ?? s.projectId,
    name: s.name,
    start_date: s.startDate,
    end_date: s.endDate,
    status: s.status,
    goal: s.goal ?? null,
    created_at: s.createdAt,
  }));
  await sql`insert into sprints ${sql(sprints)} on conflict do nothing`;
  console.log(`sprints: ${sprints.length}`);

  const pods = (await podsApi.listAllPods()).map((p) => ({
    project_slug: canonicalSlug(p.projectSlug),
    id: p.id,
    name: p.name,
    type: p.type,
    members: p.members,
  }));
  await sql`insert into pods ${sql(pods as never)} on conflict do nothing`;
  console.log(`pods: ${pods.length}`);

  const severity = new Map(TICKETS.map((t) => [t.key, t.severity ?? null]));
  const sprintIds = new Set(sprints.map((s) => s.id));
  const seeded = seedKanbanProjectsFromDashboard();
  const tickets = seeded.flatMap((proj) =>
    proj.tickets.map((t) => ({
      key: t.key,
      project_slug: canonicalSlug(proj.projectSlug),
      pod_id: t.podId,
      title: t.title,
      description: t.description,
      type: t.type,
      status: t.status,
      assignee_id: t.assigneeId,
      sprint_id: t.sprintId && sprintIds.has(t.sprintId) ? t.sprintId : null,
      severity: severity.get(t.key) ?? null,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
    }))
  );
  if (tickets.length) await sql`insert into tickets ${sql(tickets)} on conflict do nothing`;
  console.log(`tickets: ${tickets.length}`);

  const deps = seeded.flatMap((proj) =>
    proj.dependencies.map((d) => ({ project_slug: canonicalSlug(proj.projectSlug), ticket_key: d.ticketKey, blocked_by_key: d.blockedByKey }))
  );
  if (deps.length) await sql`insert into ticket_dependencies ${sql(deps)} on conflict do nothing`;
  console.log(`dependencies: ${deps.length}`);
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
