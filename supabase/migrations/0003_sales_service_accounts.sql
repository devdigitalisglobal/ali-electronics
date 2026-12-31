create table public.shop_settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'Ali Electronics', address text, phone text, ntn text, strn text,
  warranty_terms text default 'Warranty is valid only with this invoice and the matching serial number. Physical damage and voltage faults are not covered.'
);
insert into public.shop_settings(id) values (1);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0), phone text not null, address text,
  is_demo boolean not null default false, created_at timestamptz not null default now()
);

create sequence public.invoice_seq;
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique default 'AE-' || lpad(nextval('public.invoice_seq')::text, 6, '0'),
  customer_id uuid references public.customers,
  salesman_id uuid references public.profiles,
  sold_at timestamptz not null default now(),
  discount numeric(14,2) not null default 0,
  taxable numeric(14,2) not null default 0,
  tax numeric(14,2) not null default 0,
  delivery_charge numeric(14,2) not null default 0 check (delivery_charge >= 0),
  total numeric(14,2) not null default 0,
  is_demo boolean not null default false
);
create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales on delete cascade,
  product_id uuid not null references public.products,
  serial_unit_id uuid references public.serial_units,
  description text not null, serial text,
  qty int not null check (qty > 0),
  list_price numeric(14,2) not null, unit_price numeric(14,2) not null check (unit_price >= 0),
  tax_rate numeric(5,2) not null, further_tax_rate numeric(5,2) not null, tax_mode public.tax_mode not null,
  tax numeric(14,2) not null, line_total numeric(14,2) not null,
  warranty_parts_months int not null, warranty_compressor_months int not null, warranty_service_months int not null
);
-- Cost of each sold line, hidden from salesmen.
create table public.sale_item_costs (
  sale_item_id uuid primary key references public.sale_items on delete cascade,
  cost numeric(14,2) not null
);
create table public.sale_payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales on delete cascade,
  method text not null check (method in ('cash','card','bank','wallet')),
  amount numeric(14,2) not null check (amount > 0)
);
create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null unique references public.sales on delete cascade,
  address text not null, due_on date not null, assigned_to text,
  status text not null default 'pending' check (status in ('pending','out_for_delivery','delivered','installed','cancelled'))
);
create table public.warranty_claims (
  id uuid primary key default gen_random_uuid(),
  sale_item_id uuid not null references public.sale_items on delete cascade,
  problem text not null check (length(trim(problem)) > 0),
  stage text not null default 'received' check (stage in ('received','sent_to_company','repaired','replaced','rejected','returned')),
  notes text, cost numeric(14,2) not null default 0 check (cost >= 0),
  received_on date not null default (now() at time zone 'Asia/Karachi')::date,
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('rent','salaries','bills','transport','other')),
  amount numeric(14,2) not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash','card','bank','wallet')),
  spent_on date not null default (now() at time zone 'Asia/Karachi')::date,
  note text, is_demo boolean not null default false
);
create table public.cash_days (
  day date primary key,
  opening numeric(14,2) not null check (opening >= 0),
  counted numeric(14,2) check (counted >= 0),
  note text, is_demo boolean not null default false
);

-- The only way a sale is created. All prices, tax and stock are decided here, not by the browser.
-- p_items: [{product_id, qty, unit_price, serial}]  p_payments: [{method, amount}]
create function public.create_sale(p_customer uuid, p_items jsonb, p_payments jsonb, p_delivery jsonb default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_role public.app_role := public.app_role();
  v_sale uuid; v_item jsonb; p public.products; u public.serial_units;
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
    u := null;
    select c.purchase_price into v_cost from public.product_costs c where c.product_id = p.id;
    if p.tracks_serial then
      if v_qty <> 1 or v_serial is null then raise exception 'Choose one serial number per unit for %', p.name; end if;
      update public.serial_units set status = 'sold' where serial = v_serial and product_id = p.id and status = 'in_stock' returning * into u;
      if u.id is null then raise exception 'Serial % is not in stock', v_serial; end if;
      select coalesce(i.unit_cost, v_cost) into v_cost from (select 1) x left join public.purchase_items i on i.id = u.purchase_item_id;
    end if;
    update public.stock_levels set qty = qty - v_qty where product_id = p.id and qty >= v_qty;
    if not found then raise exception 'Not enough stock for %', p.name; end if;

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
    values (v_sale, p.id, u.id, p.name, u.serial, v_qty, p.selling_price, v_price,
      p.tax_rate, p.further_tax_rate, p.tax_mode, v_tax, v_line, p.warranty_parts_months, p.warranty_compressor_months, p.warranty_service_months)
    returning id into v_line_id;
    insert into public.sale_item_costs values (v_line_id, coalesce(v_cost, 0) * v_qty);
    insert into public.stock_movements(product_id, serial_unit_id, qty, kind, ref_id) values (p.id, u.id, -v_qty, 'sale', v_sale);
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

create function public.owns_sale(p_sale uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.sales s where s.id = p_sale and public.app_role() is not null
    and (public.is_staff_manager() or s.salesman_id = auth.uid()))
$$;

create trigger audit_sales after update or delete on public.sales for each row execute function public.write_audit();
create trigger audit_expenses after update or delete on public.expenses for each row execute function public.write_audit();
create trigger audit_claims after update or delete on public.warranty_claims for each row execute function public.write_audit();
create trigger audit_settings after update on public.shop_settings for each row execute function public.write_audit();

alter table public.shop_settings enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_item_costs enable row level security;
alter table public.sale_payments enable row level security;
alter table public.deliveries enable row level security;
alter table public.warranty_claims enable row level security;
alter table public.expenses enable row level security;
alter table public.cash_days enable row level security;
revoke all on public.shop_settings, public.customers, public.sales, public.sale_items, public.sale_item_costs,
  public.sale_payments, public.deliveries, public.warranty_claims, public.expenses, public.cash_days from anon, authenticated;
revoke all on sequence public.invoice_seq from anon, authenticated;
grant select on public.shop_settings, public.customers, public.sales, public.sale_items, public.sale_item_costs,
  public.sale_payments, public.deliveries, public.warranty_claims, public.expenses, public.cash_days to authenticated;
grant update on public.shop_settings, public.customers, public.deliveries, public.warranty_claims, public.cash_days to authenticated;
grant insert on public.customers, public.warranty_claims, public.expenses, public.cash_days to authenticated;
grant delete on public.expenses to authenticated;

create policy settings_read on public.shop_settings for select to authenticated using (public.app_role() is not null);
create policy settings_admin on public.shop_settings for update to authenticated using (public.app_role() = 'admin');
create policy customers_all on public.customers for all to authenticated using (public.app_role() is not null) with check (public.app_role() is not null);
create policy sales_read on public.sales for select to authenticated using (public.owns_sale(id));
create policy items_read on public.sale_items for select to authenticated using (public.owns_sale(sale_id));
create policy payments_read on public.sale_payments for select to authenticated using (public.owns_sale(sale_id));
create policy costs_read on public.sale_item_costs for select to authenticated using (public.is_staff_manager());
create policy deliveries_read on public.deliveries for select to authenticated using (public.owns_sale(sale_id));
create policy deliveries_update on public.deliveries for update to authenticated using (public.is_staff_manager());
create policy claims_read on public.warranty_claims for select to authenticated
  using (exists(select 1 from public.sale_items i where i.id = sale_item_id and public.owns_sale(i.sale_id)));
create policy claims_insert on public.warranty_claims for insert to authenticated
  with check (stage = 'received' and cost = 0 and exists(select 1 from public.sale_items i where i.id = sale_item_id and public.owns_sale(i.sale_id)));
create policy claims_update on public.warranty_claims for update to authenticated using (public.is_staff_manager());
create policy expenses_all on public.expenses for all to authenticated using (public.is_staff_manager()) with check (public.is_staff_manager());
create policy cash_all on public.cash_days for all to authenticated using (public.is_staff_manager()) with check (public.is_staff_manager());

revoke execute on function public.create_sale(uuid,jsonb,jsonb,jsonb), public.owns_sale(uuid) from public, anon;
grant execute on function public.create_sale(uuid,jsonb,jsonb,jsonb), public.owns_sale(uuid) to authenticated;
