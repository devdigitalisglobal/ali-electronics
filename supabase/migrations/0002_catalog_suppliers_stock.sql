create type public.tax_mode as enum ('standard','reduced','exempt','third_schedule');
create type public.unit_status as enum ('in_stock','sold','damaged','display','returned_to_supplier');

create table public.brands (id uuid primary key default gen_random_uuid(), name text not null unique, is_demo boolean not null default false);
create table public.categories (id uuid primary key default gen_random_uuid(), name text not null unique, is_demo boolean not null default false);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands,
  category_id uuid not null references public.categories,
  name text not null, model text not null,
  sku text not null unique, barcode text unique,
  tracks_serial boolean not null default true,
  selling_price numeric(14,2) not null check (selling_price >= 0),
  min_selling_price numeric(14,2) not null check (min_selling_price >= 0),
  tax_mode public.tax_mode not null default 'standard',
  tax_rate numeric(5,2) not null default 18 check (tax_rate between 0 and 100),
  further_tax_rate numeric(5,2) not null default 0 check (further_tax_rate between 0 and 100),
  tax_inclusive boolean not null default true,
  printed_retail_price numeric(14,2),
  warranty_parts_months int not null default 12 check (warranty_parts_months >= 0),
  warranty_compressor_months int not null default 0 check (warranty_compressor_months >= 0),
  warranty_service_months int not null default 12 check (warranty_service_months >= 0),
  min_stock int not null default 0 check (min_stock >= 0),
  image_path text,
  active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  check (min_selling_price <= selling_price),
  check (tax_mode <> 'third_schedule' or printed_retail_price is not null)
);

-- Purchase costs live apart from products so salesmen cannot reach them.
create table public.product_costs (
  product_id uuid primary key references public.products on delete cascade,
  purchase_price numeric(14,2) not null check (purchase_price >= 0)
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null, phone text, address text, ntn text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers,
  invoice_no text not null,
  purchased_on date not null default (now() at time zone 'Asia/Karachi')::date,
  total numeric(14,2) not null default 0,
  created_by uuid references public.profiles,
  is_demo boolean not null default false,
  unique (supplier_id, invoice_no)
);
create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases on delete cascade,
  product_id uuid not null references public.products,
  qty int not null check (qty > 0),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),
  supplier_warranty_months int not null default 0 check (supplier_warranty_months >= 0)
);
create table public.supplier_payments (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers,
  amount numeric(14,2) not null check (amount > 0),
  method text not null check (method in ('cash','card','bank','wallet')),
  paid_on date not null default (now() at time zone 'Asia/Karachi')::date,
  note text, created_by uuid default auth.uid() references public.profiles,
  is_demo boolean not null default false
);

create table public.stock_levels (
  product_id uuid primary key references public.products on delete cascade,
  qty int not null default 0 check (qty >= 0)
);
create table public.serial_units (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products,
  serial text not null unique check (length(trim(serial)) > 0),
  status public.unit_status not null default 'in_stock',
  purchase_item_id uuid references public.purchase_items on delete set null,
  created_at timestamptz not null default now()
);
create table public.stock_movements (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products,
  serial_unit_id uuid references public.serial_units,
  qty int not null check (qty <> 0),
  kind text not null check (kind in ('purchase','adjustment','supplier_return','damaged','display','sale','sale_return','transfer','count')),
  reason text,
  ref_id uuid,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Receiving a purchase is the only way serials and purchased stock are created.
-- items: [{product_id, qty, unit_cost, supplier_warranty_months, serials: []}]
create function public.receive_purchase(p_supplier uuid, p_invoice text, p_date date, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_item jsonb; v_item_id uuid; v_product public.products; v_qty int; v_cost numeric; v_serial text; v_unit uuid;
begin
  if not public.is_staff_manager() then raise exception 'not allowed' using errcode = '42501'; end if;
  if coalesce(jsonb_array_length(p_items), 0) = 0 then raise exception 'purchase has no items'; end if;
  insert into public.purchases(supplier_id, invoice_no, purchased_on, created_by)
    values (p_supplier, p_invoice, p_date, auth.uid()) returning id into v_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into strict v_product from public.products where id = (v_item->>'product_id')::uuid;
    v_qty := (v_item->>'qty')::int; v_cost := (v_item->>'unit_cost')::numeric;
    if v_product.tracks_serial and coalesce(jsonb_array_length(v_item->'serials'), 0) <> v_qty then
      raise exception 'serial count does not match quantity for %', v_product.sku;
    end if;
    insert into public.purchase_items(purchase_id, product_id, qty, unit_cost, supplier_warranty_months)
      values (v_id, v_product.id, v_qty, v_cost, coalesce((v_item->>'supplier_warranty_months')::int, 0))
      returning id into v_item_id;
    if v_product.tracks_serial then
      for v_serial in select jsonb_array_elements_text(v_item->'serials') loop
        insert into public.serial_units(product_id, serial, purchase_item_id)
          values (v_product.id, trim(v_serial), v_item_id) returning id into v_unit;
        insert into public.stock_movements(product_id, serial_unit_id, qty, kind, ref_id)
          values (v_product.id, v_unit, 1, 'purchase', v_id);
      end loop;
    else
      insert into public.stock_movements(product_id, qty, kind, ref_id) values (v_product.id, v_qty, 'purchase', v_id);
    end if;
    insert into public.stock_levels as s (product_id, qty) values (v_product.id, v_qty)
      on conflict (product_id) do update set qty = s.qty + excluded.qty;
    insert into public.product_costs as c (product_id, purchase_price) values (v_product.id, v_cost)
      on conflict (product_id) do update set purchase_price = excluded.purchase_price;
    update public.purchases set total = total + v_qty * v_cost where id = v_id;
  end loop;
  return v_id;
end $$;

-- Takes one unit out of saleable stock (damaged, display, returned to supplier).
create function public.remove_unit(p_serial text, p_status public.unit_status, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare u public.serial_units;
begin
  if not public.is_staff_manager() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('damaged','display','returned_to_supplier') then raise exception 'invalid status'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'reason required'; end if;
  update public.serial_units set status = p_status where serial = p_serial and status = 'in_stock' returning * into u;
  if u.id is null then raise exception 'unit is not in stock'; end if;
  update public.stock_levels set qty = qty - 1 where product_id = u.product_id;
  insert into public.stock_movements(product_id, serial_unit_id, qty, kind, reason)
    values (u.product_id, u.id, -1,
      case p_status when 'returned_to_supplier' then 'supplier_return' else p_status::text end, p_reason);
end $$;

create trigger audit_products after update or delete on public.products for each row execute function public.write_audit();
create trigger audit_costs after update or delete on public.product_costs for each row execute function public.write_audit();
create trigger audit_suppliers after update or delete on public.suppliers for each row execute function public.write_audit();
create trigger audit_payments after update or delete on public.supplier_payments for each row execute function public.write_audit();

do $$
declare t text;
begin
  foreach t in array array['brands','categories','products','product_costs','suppliers','purchases',
    'purchase_items','supplier_payments','stock_levels','serial_units','stock_movements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  -- Readable by every active staff member; none of these hold cost data.
  foreach t in array array['brands','categories','products','stock_levels','serial_units'] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.app_role() is not null)', t||'_read', t);
  end loop;
  foreach t in array array['product_costs','suppliers','purchases','purchase_items','supplier_payments','stock_movements'] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.is_staff_manager())', t||'_read', t);
  end loop;
  -- Direct edits by admin/manager. Purchases and stock change only through functions.
  foreach t in array array['brands','categories','products','product_costs','suppliers','supplier_payments'] loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_staff_manager()) with check (public.is_staff_manager())', t||'_write', t);
  end loop;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.app_role(), public.is_staff_manager(),
  public.receive_purchase(uuid,text,date,jsonb), public.remove_unit(text,public.unit_status,text) to authenticated;
revoke execute on function public.write_audit(), public.password_changed() from authenticated;
