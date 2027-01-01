-- Records when a delivery gets its driver, goes out, is delivered and is installed.
-- Safe to run more than once. Dates before this update were never saved, so old deliveries stay blank.
begin;
alter table public.deliveries
  add column if not exists assigned_at timestamptz,
  add column if not exists out_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists installed_at timestamptz,
  add column if not exists cancelled_at timestamptz;

-- The database stamps the time itself. Moving a delivery back (a correction) clears the later dates.
create or replace function public.stamp_delivery() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.assigned_to is distinct from old.assigned_to then
    new.assigned_at := case when new.assigned_to is not null then now() end;
  end if;
  if new.status is distinct from old.status then
    new.cancelled_at := case when new.status = 'cancelled' then now() end;
    if new.status = 'pending' then new.out_at := null; end if;
    if new.status = 'out_for_delivery' then new.out_at := now(); end if;
    if new.status in ('pending','out_for_delivery') then new.delivered_at := null; end if;
    if new.status = 'delivered' and old.status <> 'installed' then new.delivered_at := now(); end if;
    if new.status = 'installed' then
      new.installed_at := now();
      -- Marked installed straight from pending or on the way: it was delivered on the same visit.
      if old.status not in ('delivered','installed') then new.delivered_at := now(); end if;
    elsif new.status <> 'cancelled' then new.installed_at := null;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.stamp_delivery() from public, anon, authenticated;
drop trigger if exists stamp_delivery on public.deliveries;
create trigger stamp_delivery before update on public.deliveries for each row execute function public.stamp_delivery();
commit;
notify pgrst, 'reload schema';
