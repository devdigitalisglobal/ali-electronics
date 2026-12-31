create type public.app_role as enum ('admin','manager','salesman');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  role public.app_role not null,
  active boolean not null default true,
  must_change_password boolean not null default true,
  monthly_target numeric(14,2) not null default 0 check (monthly_target >= 0),
  commission_pct numeric(5,2) not null default 0 check (commission_pct between 0 and 100),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- Null for logged-out, disabled, or not-yet-changed temporary passwords.
create function public.app_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles
  where id = auth.uid() and active and not must_change_password
$$;

create function public.is_staff_manager() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(public.app_role() in ('admin','manager'), false)
$$;

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  table_name text not null,
  row_id text,
  old_data jsonb,
  new_data jsonb
);

create function public.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb := to_jsonb(old); n jsonb := case when tg_op = 'UPDATE' then to_jsonb(new) end;
begin
  insert into public.audit_log(actor, action, table_name, row_id, old_data, new_data)
  values (auth.uid(), tg_op, tg_table_name, coalesce(o->>'id', o->>'product_id'), o, n);
  return coalesce(new, old);
end $$;

-- A real password change (by Supabase Auth) is the only thing that clears the flag.
create function public.password_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update public.profiles set must_change_password = false where id = new.id;
  end if;
  return new;
end $$;
create trigger on_password_change after update of encrypted_password on auth.users
  for each row execute function public.password_changed();

create trigger audit_profiles after update or delete on public.profiles
  for each row execute function public.write_audit();

alter table public.profiles enable row level security;
alter table public.audit_log enable row level security;

-- Own row is readable even before the password change, so the app can redirect.
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.app_role() = 'admin');
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.app_role() = 'admin') with check (public.app_role() = 'admin');
create policy audit_admin_read on public.audit_log for select to authenticated
  using (public.app_role() = 'admin');

revoke all on public.profiles, public.audit_log from anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.audit_log to authenticated;
