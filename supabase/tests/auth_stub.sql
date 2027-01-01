-- Minimal stand-in for Supabase Auth, for local tests only. Never run on Supabase.
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text, encrypted_password text, last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- Supabase grants everything by default; reproduce that so revokes are really tested.
alter default privileges in schema public grant all on tables to anon, authenticated;
