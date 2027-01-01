-- Supplier-tracked stock without serial numbers, quantity take-outs, and dashboard sales periods.
-- Safe to run more than once. The previous version of the app keeps working after it.
begin;

-- Every physical unit has a row linked to the supplier purchase it came from. The serial is now optional.
alter table public.serial_units alter column serial drop not null;
create index if not exists serial_units_stock on public.serial_units(product_id, status);
create index if not exists serial_units_purchase_item on public.serial_units(purchase_item_id);
create index if not exists purchase_items_product on public.purchase_items(product_id);
create index if not exists sales_sold_at on public.sales(sold_at);
create sequence if not exists public.purchase_seq;
revoke all on sequence public.purchase_seq from anon, authenticated;

-- Stock that was counted but never had unit rows gets them, so quantities and units always agree.
insert into public.serial_units(product_id)
select l.product_id from public.stock_levels l
cross join lateral generate_series(1, l.qty - (select count(*)::int from public.serial_units u where u.product_id = l.product_id and u.status = 'in_stock'));

-- Receiving a purchase is the only way units are created. Serials are optional: any units without one are still counted.
-- items: [{product_id, qty, unit_cost, supplier_warranty_months, serials: []}]. A blank invoice number gets an automatic one.
create or replace function public.receive_purchase(p_supplier uuid, p_invoice text, p_date date, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_item jsonb; v_item_id uuid; v_product public.products; v_qty int; v_cost numeric; v_serial text; v_unit uuid;
  v_serials text[]; v_blank int; v_invoice text := nullif(trim(coalesce(p_invoice, '')), '');
begin
  if not public.is_staff_manager() then raise exception 'not allowed' using errcode = '42501'; end if;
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

-- Adds one product bought from one or more suppliers. Either every supplier's lot is saved or none is.
-- p_lots: [{supplier_id, invoice_no, qty, unit_cost, supplier_warranty_months, serials: []}]
create or replace function public.add_stock(p_product uuid, p_date date, p_lots jsonb)
returns void language plpgsql set search_path = '' as $$
declare v_lot jsonb;
begin
  if coalesce(jsonb_array_length(p_lots), 0) = 0 then raise exception 'Add at least one supplier'; end if;
  for v_lot in select * from jsonb_array_elements(p_lots) loop
    perform public.receive_purchase((v_lot->>'supplier_id')::uuid, v_lot->>'invoice_no', p_date,
      jsonb_build_array(v_lot || jsonb_build_object('product_id', p_product)));
  end loop;
end $$;

-- Takes units out of saleable stock. Exact serials if given; otherwise the oldest units, those without a serial first.
-- p_supplier limits it to units bought from that supplier.
create or replace function public.remove_units(p_product uuid, p_qty int, p_status public.unit_status, p_reason text,
  p_supplier uuid default null, p_serials text[] default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_serials text[] := nullif(p_serials, '{}');
begin
  if not public.is_staff_manager() then raise exception 'not allowed' using errcode = '42501'; end if;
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

-- Same rules as before, except that a unit without a serial number can be sold.
create or replace function public.create_sale(p_customer uuid, p_items jsonb, p_payments jsonb, p_delivery jsonb default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_role public.app_role := public.app_role();
  v_sale uuid; v_item jsonb; p public.products; v_ids uuid[]; v_unit uuid;
  v_qty int; v_price numeric; v_gross numeric; v_value numeric; v_tax numeric; v_line numeric;
  v_cost numeric; v_line_id uuid; v_serial text;
  v_delivery numeric := coalesce((p_delivery->>'charge')::numeric, 0);
  v_total numeric := 0; v_tax_total numeric := 0; v_disc numeric := 0; v_paid numeric;
begin
  if v_role is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if coalesce(jsonb_array_length(p_items), 0) = 0 then raise exception 'The bill has no items'; end if;
  insert into public.sales(customer_id, salesman_id) values (p_customer, auth.uid()) returning id into v_sale;
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into p from public.products where id = (v_item->>'product_id')::uuid and active;
    if p.id is null then raise exception 'Product not available'; end if;
    v_qty := (v_item->>'qty')::int; v_price := round((v_item->>'unit_price')::numeric, 2);
    v_serial := nullif(trim(coalesce(v_item->>'serial', '')), '');
    if v_qty is null or v_qty < 1 or v_price is null or v_price < 0 then raise exception 'Invalid quantity or price'; end if;
    if v_price > p.selling_price then raise exception 'Price above list price for %', p.name; end if;
    if v_price < p.min_selling_price and v_role = 'salesman' then raise exception 'Discount too high for %. Ask a manager.', p.name; end if;
    if v_serial is not null and v_qty <> 1 then raise exception 'One serial number is one unit for %', p.name; end if;

    update public.stock_levels set qty = qty - v_qty where product_id = p.id and qty >= v_qty;
    if not found then raise exception 'Not enough stock for %', p.name; end if;
    select array_agg(t.id) into v_ids from (
      select u.id from public.serial_units u
      where u.product_id = p.id and u.status = 'in_stock' and u.serial is not distinct from v_serial
      order by u.created_at, u.id limit v_qty) t;
    if coalesce(cardinality(v_ids), 0) < v_qty then
      if v_serial is not null then raise exception 'Serial % is not in stock', v_serial; end if;
      raise exception 'Choose a serial number for %', p.name;
    end if;
    update public.serial_units set status = 'sold' where id = any(v_ids);
    v_unit := case when v_qty = 1 then v_ids[1] end;
    -- Real cost of the units sold, from the supplier purchase each one came from.
    select coalesce(sum(coalesce(i.unit_cost, c.purchase_price, 0)), 0) into v_cost
      from public.serial_units u left join public.purchase_items i on i.id = u.purchase_item_id
      left join public.product_costs c on c.product_id = u.product_id where u.id = any(v_ids);

    v_gross := v_price * v_qty;
    if p.tax_mode = 'exempt' then v_tax := 0; v_value := v_gross; v_line := v_gross;
    elsif p.tax_mode = 'third_schedule' then v_tax := round(p.printed_retail_price * v_qty * p.tax_rate / 100, 2); v_value := v_gross - v_tax; v_line := v_gross;
    elsif p.tax_inclusive then v_tax := round(v_gross * p.tax_rate / (100 + p.tax_rate + p.further_tax_rate), 2); v_value := v_gross * 100 / (100 + p.tax_rate + p.further_tax_rate); v_line := v_gross;
    else v_tax := round(v_gross * p.tax_rate / 100, 2); v_value := v_gross; v_line := v_gross + v_tax;
    end if;
    if p.further_tax_rate > 0 and p.tax_mode <> 'exempt' then
      v_tax := v_tax + round(v_value * p.further_tax_rate / 100, 2);
      if not p.tax_inclusive and p.tax_mode <> 'third_schedule' then v_line := v_line + round(v_value * p.further_tax_rate / 100, 2); end if;
    end if;

    insert into public.sale_items(sale_id, product_id, serial_unit_id, description, serial, qty, list_price, unit_price,
      tax_rate, further_tax_rate, tax_mode, tax, line_total, warranty_parts_months, warranty_compressor_months, warranty_service_months)
    values (v_sale, p.id, v_unit, p.name, v_serial, v_qty, p.selling_price, v_price,
      p.tax_rate, p.further_tax_rate, p.tax_mode, v_tax, v_line, p.warranty_parts_months, p.warranty_compressor_months, p.warranty_service_months)
    returning id into v_line_id;
    insert into public.sale_item_costs values (v_line_id, v_cost);
    insert into public.stock_movements(product_id, serial_unit_id, qty, kind, ref_id) values (p.id, v_unit, -v_qty, 'sale', v_sale);
    v_total := v_total + v_line; v_tax_total := v_tax_total + v_tax; v_disc := v_disc + (p.selling_price - v_price) * v_qty;
  end loop;

  v_total := v_total + v_delivery;
  select coalesce(sum((x->>'amount')::numeric), 0) into v_paid from jsonb_array_elements(p_payments) x;
  if abs(v_paid - v_total) > 0.5 then raise exception 'Payment (%) must equal the bill total (%)', v_paid, v_total; end if;
  insert into public.sale_payments(sale_id, method, amount)
    select v_sale, x->>'method', (x->>'amount')::numeric from jsonb_array_elements(p_payments) x where (x->>'amount')::numeric > 0;
  update public.sales set total = v_total, tax = v_tax_total, taxable = v_total - v_delivery - v_tax_total,
    discount = v_disc, delivery_charge = v_delivery where id = v_sale;
  if p_delivery ? 'address' then
    insert into public.deliveries(sale_id, address, due_on) values (v_sale, p_delivery->>'address', (p_delivery->>'due_on')::date);
  end if;
  return v_sale;
end $$;

-- Dashboard totals for each period, added up in the database so long periods are complete and fast.
-- Managers see the whole shop; a salesman sees only his own sales and never profit.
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
      'profit', case when v_staff then (select coalesce(sum(taxable), 0) from s)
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

revoke execute on function public.add_stock(uuid,date,jsonb), public.sales_overview(),
  public.remove_units(uuid,int,public.unit_status,text,uuid,text[]) from public, anon;
grant execute on function public.add_stock(uuid,date,jsonb), public.sales_overview(),
  public.remove_units(uuid,int,public.unit_status,text,uuid,text[]) to authenticated;
commit;

-- Lets the app see the new functions straight away.
notify pgrst, 'reload schema';
