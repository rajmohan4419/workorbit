-- service_role (used by Edge Functions and any other admin/server-side client)
-- had no table-level GRANTs on almost the entire public schema. BYPASSRLS only
-- skips row-level security policies; it does NOT substitute for the base
-- Postgres GRANT system, which is checked first. This is why the service-role
-- "admin client" in invite-member (and any other server-side code) was getting
-- "permission denied for table ..." even though it correctly bypasses RLS.

grant usage on schema public to service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all routines in schema public to service_role;

-- Make sure this doesn't happen again for tables/sequences/functions created later
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on routines to service_role;
