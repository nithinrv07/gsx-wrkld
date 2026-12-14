-- GitHub pull requests linked to tickets. Filled by the GitHub webhook
-- (POST /api/github/webhook) when a PR's title or branch names a ticket key,
-- e.g. "PHO-12 Fix login" or branch "pho-12-login". One row per ticket and PR.
-- RLS stays on with no policies: only the server reads and writes this.
create table if not exists ticket_pull_requests (
  ticket_key  text not null references tickets(key) on update cascade on delete cascade,
  repo        text not null,                       -- owner/name
  number      integer not null,
  title       text not null default '',
  url         text not null,
  author      text not null default '',            -- GitHub login
  state       text not null check (state in ('draft', 'open', 'merged', 'closed')),
  updated_at  timestamptz not null default now(),
  primary key (ticket_key, repo, number)
);
create index if not exists ticket_pull_requests_ticket on ticket_pull_requests (ticket_key);
alter table ticket_pull_requests enable row level security;
