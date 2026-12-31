-- DEMO data only: made-up models, prices, stock and people. Run once in the SQL Editor after the migrations.
do $$
declare
  spec jsonb := '{"Haier":["Refrigerator","Air Conditioner","Washing Machine","LED TV","Deep Freezer"],
    "Dawlance":["Refrigerator","Air Conditioner","Washing Machine","Microwave Oven","Deep Freezer"],
    "PEL":["Refrigerator","Air Conditioner","Deep Freezer","Water Dispenser"],
    "Gree":["Air Conditioner"],
    "Orient":["Refrigerator","Air Conditioner","LED TV","Water Dispenser","Microwave Oven"],
    "Samsung":["Refrigerator","LED TV","Washing Machine","Microwave Oven","Mobile Phone"],
    "TCL":["LED TV","Air Conditioner"],
    "Kenwood":["Air Conditioner","Microwave Oven","Washing Machine","Water Dispenser","Small Appliance"]}';
  base jsonb := '{"Refrigerator":85000,"Air Conditioner":135000,"Washing Machine":48000,"LED TV":62000,"Deep Freezer":72000,
    "Microwave Oven":27000,"Water Dispenser":31000,"Mobile Phone":58000,"Small Appliance":14000}';
  b text; cats jsonb; c text; i int; j int; v_brand uuid; v_cat uuid; v_prod uuid; v_price numeric; v_cost numeric;
  v_qty int; v_supplier uuid; v_purchase uuid; v_item uuid; v_suppliers uuid[] := '{}'; v_admin uuid;
  v_sale uuid; v_line uuid; u record; v_cust uuid[] := '{}'; v_tax numeric; v_when timestamptz; n int := 0;
begin
  if exists (select 1 from public.products where is_demo) then raise exception 'Demo data already loaded'; end if;
  select id into v_admin from public.profiles where role = 'admin' order by created_at limit 1;
  for i in 1..5 loop
    insert into public.suppliers(name, phone, address, is_demo)
    values ((array['DEMO Metro Distributors','DEMO Indus Traders','DEMO Punjab Appliances','DEMO Karachi Wholesale','DEMO Frontier Supplies'])[i],
      '0300-000000'||i, (array['Lahore','Karachi','Faisalabad','Karachi','Peshawar'])[i], true) returning id into v_supplier;
    v_suppliers := v_suppliers || v_supplier;
    insert into public.purchases(supplier_id, invoice_no, purchased_on, created_by, is_demo)
      values (v_supplier, 'DEMO-P'||i, current_date - 40, v_admin, true);
  end loop;
  j := 0;
  for b, cats in select key, value from jsonb_each(spec) loop
    insert into public.brands(name, is_demo) values (b, true) on conflict (name) do update set name = excluded.name returning id into v_brand;
    for i in 1..20 loop
      j := j + 1;
      c := cats->>((i-1) % jsonb_array_length(cats));
      insert into public.categories(name, is_demo) values (c, true) on conflict (name) do update set name = excluded.name returning id into v_cat;
      v_price := round(((base->>c)::numeric * (0.82 + i * 0.028)) / 500) * 500;
      v_cost := round(v_price * 0.72 / 100) * 100;
      v_qty := case when i % 7 = 0 then 1 else 3 + (i * 3) % 6 end;
      insert into public.products(brand_id, category_id, name, model, sku, barcode, selling_price, min_selling_price,
        warranty_parts_months, warranty_compressor_months, warranty_service_months, min_stock, is_demo)
      values (v_brand, v_cat, b||' '||c||' '||(array['Classic','Plus','Inverter','Smart','Elite'])[1 + i % 5],
        'DEMO-'||upper(left(b,3))||'-'||(100+i), 'DEMO-SKU-'||lpad(j::text,4,'0'), '890'||lpad(j::text,10,'0'),
        v_price, round(v_price * 0.95 / 100) * 100, 12,
        case when c in ('Refrigerator','Air Conditioner','Deep Freezer') then 60 else 0 end, 24, 2, true)
      returning id into v_prod;
      insert into public.product_costs values (v_prod, v_cost);
      v_supplier := v_suppliers[1 + j % 5];
      select id into v_purchase from public.purchases where supplier_id = v_supplier and invoice_no like 'DEMO-P%';
      insert into public.purchase_items(purchase_id, product_id, qty, unit_cost, supplier_warranty_months)
        values (v_purchase, v_prod, v_qty, v_cost, 12) returning id into v_item;
      for n in 1..v_qty loop
        insert into public.serial_units(product_id, serial, purchase_item_id) values (v_prod, 'DEMO'||lpad(j::text,4,'0')||'-'||n, v_item);
      end loop;
      insert into public.stock_levels values (v_prod, v_qty);
      update public.purchases set total = total + v_qty * v_cost where id = v_purchase;
      insert into public.stock_movements(product_id, qty, kind, ref_id) values (v_prod, v_qty, 'purchase', v_purchase);
    end loop;
  end loop;
  for i in 1..20 loop
    insert into public.customers(name, phone, address, is_demo)
    values ('DEMO '||(array['Ahmed','Bilal','Sana','Usman','Ayesha','Hamza','Fatima','Imran','Zainab','Kashif'])[1+(i-1)%10]||' '||
      (array['Khan','Malik','Sheikh','Butt'])[1+(i-1)/5], '0301-'||lpad(i::text,7,'0'), 'DEMO address, Lahore', true)
    returning id into v_sale;
    v_cust := v_cust || v_sale;
  end loop;
  -- 90 sales spread over the last 30 days
  n := 0;
  for u in select s.id as unit, s.serial, p.*, c.purchase_price as cost from public.serial_units s
      join public.products p on p.id = s.product_id join public.product_costs c on c.product_id = p.id
      where p.is_demo and s.serial like '%-1' order by md5(s.serial) limit 90 loop
    n := n + 1;
    v_when := now() - make_interval(days => (n % 30), hours => (n % 7));
    v_price := case when n % 4 = 0 then u.min_selling_price else u.selling_price end;
    v_tax := round(v_price * 18 / 118, 2);
    insert into public.sales(customer_id, salesman_id, sold_at, discount, taxable, tax, total, is_demo)
      values (v_cust[1 + n % 20], v_admin, v_when, u.selling_price - v_price, v_price - v_tax, v_tax, v_price, true) returning id into v_sale;
    insert into public.sale_items(sale_id, product_id, serial_unit_id, description, serial, qty, list_price, unit_price, tax_rate,
      further_tax_rate, tax_mode, tax, line_total, warranty_parts_months, warranty_compressor_months, warranty_service_months)
    values (v_sale, u.id, u.unit, u.name, u.serial, 1, u.selling_price, v_price, 18, 0, 'standard', v_tax, v_price,
      u.warranty_parts_months, u.warranty_compressor_months, u.warranty_service_months) returning id into v_line;
    insert into public.sale_item_costs values (v_line, u.cost);
    insert into public.sale_payments(sale_id, method, amount) values (v_sale, (array['cash','card','bank','wallet'])[1 + n % 4], v_price);
    update public.serial_units set status = 'sold' where id = u.unit;
    update public.stock_levels set qty = qty - 1 where product_id = u.id;
    insert into public.stock_movements(product_id, serial_unit_id, qty, kind, ref_id) values (u.id, u.unit, -1, 'sale', v_sale);
    if n % 9 = 0 then
      insert into public.deliveries(sale_id, address, due_on, status) values (v_sale, 'DEMO address, Lahore', current_date + (n % 4), case when n % 18 = 0 then 'delivered' else 'pending' end);
    end if;
    if n % 15 = 0 then
      insert into public.warranty_claims(sale_item_id, problem, stage) values (v_line, 'DEMO: not cooling / not powering on', case when n % 30 = 0 then 'sent_to_company' else 'received' end);
    end if;
  end loop;
  insert into public.expenses(category, amount, spent_on, note, is_demo)
  select (array['rent','salaries','bills','transport','other'])[1 + g % 5], (array[60000,45000,12000,3500,2000])[1 + g % 5], current_date - g * 2, 'DEMO expense', true
  from generate_series(0, 13) g;
end $$;
