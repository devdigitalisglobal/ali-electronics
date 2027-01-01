-- Delivery times can be typed in or corrected, and a supplier can never be paid more than is owed.
-- Safe to run more than once. Existing payments are not changed.
begin;

-- A time sent with the change is kept. Otherwise the database stamps the moment itself, as before.
create or replace function public.stamp_delivery() returns trigger
language plpgsql set search_path = '' as $$
declare
  keep_assigned boolean := new.assigned_at is distinct from old.assigned_at;
  keep_out boolean := new.out_at is distinct from old.out_at;
  keep_delivered boolean := new.delivered_at is distinct from old.delivered_at;
begin
  if new.assigned_to is null then new.assigned_at := null;
  elsif new.assigned_to is distinct from old.assigned_to and not keep_assigned then new.assigned_at := now();
  end if;
  if new.status is distinct from old.status then
    new.cancelled_at := case when new.status = 'cancelled' then now() end;
    if new.status = 'out_for_delivery' and not keep_out then new.out_at := now(); end if;
    -- Installed straight from pending or on the way: it was delivered on the same visit.
    if not keep_delivered and ((new.status = 'delivered' and old.status <> 'installed')
      or (new.status = 'installed' and old.status <> 'delivered')) then new.delivered_at := now(); end if;
    if new.status = 'installed' then new.installed_at := now();
    elsif new.status <> 'cancelled' then new.installed_at := null; end if;
  end if;
  -- Moving a delivery back clears the later dates.
  if new.status = 'pending' then new.out_at := null; end if;
  if new.status in ('pending','out_for_delivery') then new.delivered_at := null; end if;
  return new;
end $$;

create or replace function public.limit_supplier_payment() returns trigger
language plpgsql set search_path = '' as $$
declare v_owed numeric;
begin
  -- One payment per supplier at a time, so two at once cannot both pass.
  perform 1 from public.suppliers where id = new.supplier_id for update;
  select coalesce((select sum(total) from public.purchases where supplier_id = new.supplier_id), 0)
    - coalesce((select sum(amount) from public.supplier_payments where supplier_id = new.supplier_id and id <> new.id), 0) into v_owed;
  if new.amount > v_owed then
    raise exception 'Payment not saved. You owe this supplier Rs %, so this is Rs % extra.',
      to_char(greatest(v_owed, 0), 'FM999,999,999,990'), to_char(new.amount - greatest(v_owed, 0), 'FM999,999,999,990');
  end if;
  return new;
end $$;
revoke execute on function public.limit_supplier_payment() from public, anon, authenticated;
drop trigger if exists limit_supplier_payment on public.supplier_payments;
create trigger limit_supplier_payment before insert or update of amount, supplier_id on public.supplier_payments
  for each row execute function public.limit_supplier_payment();
commit;
