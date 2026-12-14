-- Link people to their Supabase Auth (GitHub) login.
-- A person row is created on first sign-in (never matched by handle or email,
-- which anyone could claim). RLS stays on with no policies: only the server reads this.
alter table people add column if not exists auth_user_id uuid unique;
