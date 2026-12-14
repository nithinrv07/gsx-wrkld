-- Link people to their Supabase Auth (GitHub) login.
-- A person row is matched on first sign-in by GitHub handle, else created
-- as a Contributor. RLS stays on with no policies: only the server reads this.
alter table people add column if not exists auth_user_id uuid unique;
