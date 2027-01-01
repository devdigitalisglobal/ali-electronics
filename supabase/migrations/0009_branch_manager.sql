-- Branch manager role: sales, stock and deliveries, but never suppliers, purchase prices or profit.
-- Also lets the admin give staff their own logins. Safe to run more than once; no data is changed or deleted.
begin;

create or replace function public.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(public.app_role() = 'admin', false)
$$;

-- Suppliers, what was paid for stock, and the cost of each sale are for the admin only.
do $$
declare t text;
begin
  foreach t in array array['product_costs','suppliers','purchases','purchase_items','supplier_payments'] loop
    execute format('alter policy %I on public.%I using (public.is_admin())', t||'_read', t);
  end loop;
  foreach t in array array['product_costs','suppliers','supplier_payments'] loop
    execute format('alter policy %I on public.%I using (public.is_admin()) with check (public.is_admin())', t||'_write', t);
  end loop;
end $$;
alter policy costs_read on public.sale_item_costs using (public.is_admin());
-- A manager sees staff names on bills.
alter policy profiles_read on public.profiles using (id = auth.uid() or public.is_staff_manager());

-- Buying stock is the admin's job. Otherwise the same as before.
create or replace function public.receive_purchase(p_supplier uuid, p_invoice text, p_date date, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_item jsonb; v_item_id uuid; v_product public.products; v_qty int; v_cost numeric; v_serial text; v_unit uuid;
  v_serials text[]; v_blank int; v_invoice text := nullif(trim(coalesce(p_invoice, '')), '');
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if coalesce(jsonb_array_length(p_items), 0) = 0 then raise exception 'Add at least one product'; end if;
  if exists (select 1 from public.purchases where supplier_id = p_supplier and invoice_no = v_invoice) then
    raise exception 'Invoice % from this supplier is already saved', v_invoice;
  end if;
  insert into public.purchases(supplier_id, invoice_no, purchased_on, created_by)
    values (p_supplier, coalesce(v_invoice, 'P-' || lpad(nextval('public.purchase_seq')::text, 6, '0')), p_date, auth.uid()) returning id into v_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid;
    if v_product.id is null then raise exception 'Product not found'; end if;
    v_qty := (v_item->>'qty')::int; v_cost := (v_item->>'unit_cost')::numeric;
    if v_qty is null or v_qty < 1 or v_qty > 1000 then raise exception 'Units must be between 1 and 1000 for %', v_product.name; end if;
    if v_cost is null or v_cost < 0 then raise exception 'Enter the cost per unit for %', v_product.name; end if;
    select coalesce(array_agg(trim(x)), '{}') into v_serials
      from jsonb_array_elements_text(coalesce(v_item->'serials', '[]')) x where trim(x) <> '';
    v_blank := v_qty - cardinality(v_serials);
    if v_blank < 0 then raise exception 'More serial numbers than units for %', v_product.name; end if;
    insert into public.purchase_items(purchase_id, product_id, qty, unit_cost, supplier_warranty_months)
      values (v_id, v_product.id, v_qty, v_cost, coalesce((v_item->>'supplier_warranty_months')::int, 0))
      returning id into v_item_id;
    -- Taken before the units, in the same order as sales and take-outs.
    insert into public.stock_levels as s (product_id, qty) values (v_product.id, v_qty)
      on conflict (product_id) do update set qty = s.qty + excluded.qty;
    foreach v_serial in array v_serials loop
      if exists (select 1 from public.serial_units where serial = v_serial) then
        raise exception 'Serial % is already in the system', v_serial;
      end if;
      insert into public.serial_units(product_id, serial, purchase_item_id)
        values (v_product.id, v_serial, v_item_id) returning id into v_unit;
      insert into public.stock_movements(product_id, serial_unit_id, qty, kind, ref_id)
        values (v_product.id, v_unit, 1, 'purchase', v_id);
    end loop;
    if v_blank > 0 then
      insert into public.serial_units(product_id, purchase_item_id) select v_product.id, v_item_id from generate_series(1, v_blank);
      insert into public.stock_movements(product_id, qty, kind, ref_id) values (v_product.id, v_blank, 'purchase', v_id);
    end if;
    insert into public.product_costs as c (product_id, purchase_price) values (v_product.id, v_cost)
      on conflict (product_id) do update set purchase_price = excluded.purchase_price;
    update public.purchases set total = total + v_qty * v_cost where id = v_id;
  end loop;
  return v_id;
end $$;

-- Otherwise the same as before.
create or replace function public.remove_units(p_product uuid, p_qty int, p_status public.unit_status, p_reason text,
  p_supplier uuid default null, p_serials text[] default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_serials text[] := nullif(p_serials, '{}');
begin
  if not public.is_staff_manager() then raise exception 'not allowed' using errcode = '42501'; end if;
  if not public.is_admin() and (p_supplier is not null or p_status = 'returned_to_supplier') then
    raise exception 'Only the admin can return stock to a supplier' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('damaged','display','returned_to_supplier') then raise exception 'invalid status'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'Enter a reason'; end if;
  if p_qty is null or p_qty < 1 then raise exception 'Enter how many units to take out'; end if;
  if v_serials is not null and cardinality(v_serials) <> p_qty then raise exception 'Units must match the serial numbers chosen'; end if;
  -- One stock change per product at a time.
  perform 1 from public.stock_levels where product_id = p_product for update;
  select array_agg(t.id) into v_ids from (
    select u.id from public.serial_units u
      left join public.purchase_items i on i.id = u.purchase_item_id left join public.purchases p on p.id = i.purchase_id
    where u.product_id = p_product and u.status = 'in_stock'
      and (p_supplier is null or p.supplier_id = p_supplier)
      and (v_serials is null or u.serial = any(v_serials))
    order by (u.serial is not null), u.created_at, u.id limit p_qty) t;
  if coalesce(cardinality(v_ids), 0) < p_qty then
    raise exception 'Only % unit(s) available to take out', coalesce(cardinality(v_ids), 0);
  end if;
  update public.serial_units set status = p_status where id = any(v_ids);
  update public.stock_levels set qty = qty - p_qty where product_id = p_product;
  -- One history line per serial; units without a serial are grouped by the purchase they came from.
  insert into public.stock_movements(product_id, serial_unit_id, qty, kind, reason, ref_id)
  select p_product, case when u.serial is not null then u.id end, -count(*)::int,
    case p_status when 'returned_to_supplier' then 'supplier_return' else p_status::text end, trim(p_reason), i.purchase_id
  from public.serial_units u left join public.purchase_items i on i.id = u.purchase_item_id
  where u.id = any(v_ids) group by 2, i.purchase_id;
end $$;

-- Otherwise the same as before.
create or replace function public.remove_unit(p_serial text, p_status public.unit_status, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare u public.serial_units;
begin
  if not public.is_staff_manager() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status = 'returned_to_supplier' and not public.is_admin() then
    raise exception 'Only the admin can return stock to a supplier' using errcode = '42501';
  end if;
  if p_status not in ('damaged','display','returned_to_supplier') then raise exception 'invalid status'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'reason required'; end if;
  update public.serial_units set status = p_status where serial = p_serial and status = 'in_stock' returning * into u;
  if u.id is null then raise exception 'unit is not in stock'; end if;
  update public.stock_levels set qty = qty - 1 where product_id = u.product_id;
  insert into public.stock_movements(product_id, serial_unit_id, qty, kind, reason)
    values (u.product_id, u.id, -1,
      case p_status when 'returned_to_supplier' then 'supplier_return' else p_status::text end, p_reason);
end $$;

-- Dashboard totals, the same as before except that only the admin gets profit.
create or replace function public.sales_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'Asia/Karachi')::date; v_staff boolean := public.is_staff_manager(); v_out jsonb := '{}'; r record; v jsonb;
begin
  if public.app_role() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  for r in select * from (values
    ('today', v_today, v_today, v_today - 1, 'hour'),
    ('yesterday', v_today - 1, v_today - 1, v_today - 2, 'hour'),
    ('week', v_today - 6, v_today, v_today - 13, 'day'),
    ('month', v_today - 29, v_today, v_today - 59, 'day'),
    ('half', (v_today - interval '6 months')::date + 1, v_today, (v_today - interval '12 months')::date + 1, 'month'),
    ('calendar', date_trunc('month', v_today)::date, v_today, date_trunc('month', v_today)::date, 'day')
  ) as t(key, d1, d2, prev, grain) loop
    with s as (
      select x.id, x.total, x.taxable, x.sold_at at time zone 'Asia/Karachi' as at from public.sales x
      where x.sold_at >= r.d1::timestamp at time zone 'Asia/Karachi' and x.sold_at < (r.d2 + 1)::timestamp at time zone 'Asia/Karachi'
        and (v_staff or x.salesman_id = auth.uid())
    ), i as (select si.* from public.sale_items si join s on s.id = si.sale_id)
    select jsonb_build_object('from', r.d1, 'to', r.d2, 'grain', r.grain,
      'total', (select coalesce(sum(total), 0) from s), 'invoices', (select count(*) from s),
      'units', (select coalesce(sum(qty), 0) from i),
      'previous', (select coalesce(sum(x.total), 0) from public.sales x
        where x.sold_at >= r.prev::timestamp at time zone 'Asia/Karachi' and x.sold_at < r.d1::timestamp at time zone 'Asia/Karachi'
          and (v_staff or x.salesman_id = auth.uid())),
      'profit', case when public.is_admin() then (select coalesce(sum(taxable), 0) from s)
        - (select coalesce(sum(c.cost), 0) from public.sale_item_costs c join i on i.id = c.sale_item_id) end,
      'methods', (select coalesce(jsonb_agg(jsonb_build_object('label', m.method, 'sales', m.amount) order by m.amount desc), '[]')
        from (select p.method, sum(p.amount) as amount from public.sale_payments p join s on s.id = p.sale_id group by 1) m),
      'brands', (select coalesce(jsonb_agg(jsonb_build_object('label', b.name, 'sales', b.amount) order by b.amount desc), '[]')
        from (select br.name, sum(i.line_total) as amount from i join public.products p on p.id = i.product_id join public.brands br on br.id = p.brand_id group by 1 order by 2 desc limit 8) b),
      'best', (select coalesce(jsonb_agg(jsonb_build_object('label', b.description, 'qty', b.qty) order by b.qty desc, b.description), '[]')
        from (select description, sum(qty) as qty from i group by 1 order by 2 desc, 1 limit 5) b),
      'trend', (select jsonb_agg(jsonb_build_object('at', to_char(g.at, 'YYYY-MM-DD"T"HH24:MI'), 'sales', coalesce(t.amount, 0)) order by g.at)
        from generate_series(date_trunc(r.grain, r.d1::timestamp), r.d2::timestamp + interval '23 hours', ('1 ' || r.grain)::interval) g(at)
        left join (select date_trunc(r.grain, at) as at, sum(total) as amount from s group by 1) t on t.at = g.at)
    ) into v;
    v_out := v_out || jsonb_build_object(r.key, v);
  end loop;
  return v_out;
end $$;

-- What arrived, when, and how many pieces. Carries no supplier, invoice or price, so a manager can see it.
create or replace function public.stock_arrivals(p_product uuid default null)
returns table (arrived_on date, product_id uuid, name text, model text, pieces bigint, in_stock bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff_manager() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select b.purchased_on, p.id, p.name, p.model, sum(i.qty)::bigint,
      sum((select count(*) from public.serial_units u where u.purchase_item_id = i.id and u.status = 'in_stock'))::bigint
    from public.purchase_items i join public.purchases b on b.id = i.purchase_id join public.products p on p.id = i.product_id
    where p_product is null or i.product_id = p_product
    group by b.purchased_on, p.id order by b.purchased_on desc, p.name, p.id limit 500;
end $$;

-- Gives a login made by Supabase Auth its role. Passwords never pass through here.
create or replace function public.add_staff(p_id uuid, p_name text, p_role public.app_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_role is null or p_role = 'admin' then raise exception 'Choose branch manager or salesman'; end if;
  insert into public.profiles(id, full_name, role, must_change_password) values (p_id, trim(p_name), p_role, true);
  insert into public.audit_log(actor, action, table_name, row_id, new_data)
    values (auth.uid(), 'INSERT', 'profiles', p_id::text, jsonb_build_object('full_name', trim(p_name), 'role', p_role));
end $$;

create or replace function public.staff_list()
returns table (id uuid, full_name text, email text, role public.app_role, active boolean, must_change_password boolean, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select p.id, p.full_name, u.email::text, p.role, p.active, p.must_change_password, u.last_sign_in_at
    from public.profiles p join auth.users u on u.id = p.id order by p.role, p.full_name, p.id;
end $$;

revoke execute on function public.is_admin(), public.stock_arrivals(uuid), public.add_staff(uuid,text,public.app_role), public.staff_list() from public, anon;
grant execute on function public.is_admin(), public.stock_arrivals(uuid), public.add_staff(uuid,text,public.app_role), public.staff_list() to authenticated;
commit;

-- Lets the app see the new functions straight away.
notify pgrst, 'reload schema';
