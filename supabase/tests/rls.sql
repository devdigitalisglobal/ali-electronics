\set ON_ERROR_STOP on
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','a@t','x'),
 ('00000000-0000-0000-0000-00000000000b','s@t','x'),
 ('00000000-0000-0000-0000-00000000000c','n@t','x');
insert into profiles(id, full_name, role, must_change_password) values
 ('00000000-0000-0000-0000-00000000000a','Admin','admin',false),
 ('00000000-0000-0000-0000-00000000000b','Sales','salesman',false),
 ('00000000-0000-0000-0000-00000000000c','New','admin',true);
insert into brands(id,name) values ('10000000-0000-0000-0000-000000000001','Haier');
insert into categories(id,name) values ('20000000-0000-0000-0000-000000000001','Refrigerators');
insert into products(id,brand_id,category_id,name,model,sku,selling_price,min_selling_price)
 values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',
 '20000000-0000-0000-0000-000000000001','Fridge','DEMO-1','SKU1',100000,95000);
insert into suppliers(id,name) values ('40000000-0000-0000-0000-000000000001','Supplier');

create function pg_temp.denied(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok, refused: %', sqlerrm; return; end;
  raise exception 'SHOULD HAVE BEEN REFUSED: %', q;
end $$;
create function pg_temp.expect(q text, n bigint) returns void language plpgsql as $$
declare v bigint;
begin
  execute q into v;
  if v is distinct from n then raise exception 'FAILED % got % want %', q, v, n; end if;
  raise notice 'ok: % = %', q, n;
end $$;

-- admin receives stock
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000a';
select receive_purchase('40000000-0000-0000-0000-000000000001','INV1','2026-12-31',
 '[{"product_id":"30000000-0000-0000-0000-000000000001","qty":2,"unit_cost":80000,"serials":["A1","A2"]}]');
select pg_temp.expect('select qty from stock_levels', 2);
select pg_temp.denied($q$select receive_purchase('40000000-0000-0000-0000-000000000001','INV2','2026-12-31',
 '[{"product_id":"30000000-0000-0000-0000-000000000001","qty":1,"unit_cost":1,"serials":["A1"]}]')$q$);
select pg_temp.denied('update stock_levels set qty = 99');
select remove_unit('A1','damaged','dented');
select pg_temp.denied($q$select remove_unit('A1','damaged','again')$q$);
select pg_temp.expect('select qty from stock_levels', 1);

-- salesman
set test.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.expect('select count(*) from products', 1);
select pg_temp.expect('select count(*) from product_costs', 0);
select pg_temp.expect('select count(*) from suppliers', 0);
select pg_temp.expect('select count(*) from purchases', 0);
select pg_temp.expect('select count(*) from purchase_items', 0);
select pg_temp.expect('select count(*) from stock_movements', 0);
select pg_temp.expect('select count(*) from audit_log', 0);
select pg_temp.expect('select count(*) from profiles', 1);
select pg_temp.expect($q$with u as (update products set selling_price = 1 returning 1) select count(*) from u$q$, 0);
select pg_temp.expect($q$with u as (update profiles set role = 'admin' returning 1) select count(*) from u$q$, 0);
select pg_temp.denied($q$select remove_unit('A2','damaged','x')$q$);
select pg_temp.denied($q$insert into suppliers(name) values ('x')$q$);

-- temporary password not yet changed: no access
set test.uid = '00000000-0000-0000-0000-00000000000c';
select pg_temp.expect('select count(*) from products', 0);

-- logged out
reset test.uid; set role anon;
select pg_temp.denied('select * from products');
select pg_temp.denied('select * from profiles');
select pg_temp.denied('select app_role()');

-- password change clears the flag
reset role;
update auth.users set encrypted_password = 'y' where email = 'n@t';
select pg_temp.expect('select count(*) from profiles where must_change_password', 0);
select pg_temp.expect('select count(*) from pg_tables where schemaname = ''public'' and not rowsecurity', 0);

-- sales rules
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.denied($q$select create_sale(null,'[{"product_id":"30000000-0000-0000-0000-000000000001","qty":1,"unit_price":90000,"serial":"A2"}]','[{"method":"cash","amount":90000}]')$q$);
select pg_temp.denied($q$select create_sale(null,'[{"product_id":"30000000-0000-0000-0000-000000000001","qty":1,"unit_price":100000,"serial":"A2"}]','[{"method":"cash","amount":1}]')$q$);
select create_sale(null,'[{"product_id":"30000000-0000-0000-0000-000000000001","qty":1,"unit_price":100000,"serial":"A2"}]','[{"method":"cash","amount":100000}]');
select pg_temp.denied($q$select create_sale(null,'[{"product_id":"30000000-0000-0000-0000-000000000001","qty":1,"unit_price":100000,"serial":"A2"}]','[{"method":"cash","amount":100000}]')$q$);
select pg_temp.expect('select count(*) from sales', 1);
select pg_temp.expect('select tax::bigint from sales', 15254);
select pg_temp.expect('select count(*) from sale_item_costs', 0);
select pg_temp.expect('select count(*) from expenses', 0);
select pg_temp.denied('update sales set total = 1');
select pg_temp.denied('delete from sales');
select pg_temp.denied('select remove_demo_data()');
reset role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000d','s2@t','x');
insert into profiles(id, full_name, role, must_change_password) values ('00000000-0000-0000-0000-00000000000d','Other','salesman',false);
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000d';
select pg_temp.expect('select count(*) from sales', 0);
select pg_temp.expect('select count(*) from sale_items', 0);
select pg_temp.expect('select count(*) from sale_payments', 0);

-- demo data loads and is removed completely
reset role; reset test.uid;
\i seed_demo.sql
select pg_temp.expect('select count(*) from products where is_demo', 160);
select pg_temp.expect('select count(*) from sales where is_demo', 90);
select pg_temp.expect('select count(*) from stock_levels where qty < 0', 0);
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000a';
select remove_demo_data();
select pg_temp.expect('select count(*) from products', 1);
select pg_temp.expect('select count(*) from sales', 1);
reset role;
select pg_temp.expect('select count(*) from pg_tables where schemaname = ''public'' and not rowsecurity', 0);

-- checkout with typed customer details
reset role;
insert into serial_units(product_id, serial) values ('30000000-0000-0000-0000-000000000001','C1');
update stock_levels set qty = qty + 1 where product_id = '30000000-0000-0000-0000-000000000001';
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.denied($q$select checkout('{"name":"Ali","phone":"1","address":""}','[]','[]')$q$);
select pg_temp.denied($q$select checkout('{"name":"Ghost","phone":"9","address":"x"}','[]','[]')$q$);
select pg_temp.expect($q$select count(*) from customers where name = 'Ghost'$q$, 0);
select checkout('{"name":"Ali","phone":"0300","address":"Lahore"}','[{"product_id":"30000000-0000-0000-0000-000000000001","qty":1,"unit_price":100000,"serial":"C1"}]','[{"method":"cash","amount":100000}]');
select pg_temp.expect($q$select count(*) from customers where name = 'Ali'$q$, 1);
reset role; reset test.uid; set role anon;
select pg_temp.denied($q$select checkout('{}','[]','[]')$q$);
reset role;

-- stock by supplier, with and without serial numbers
insert into suppliers(id,name) values ('40000000-0000-0000-0000-000000000002','Second');
insert into products(id,brand_id,category_id,name,model,sku,selling_price,min_selling_price)
 values ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001',
 '20000000-0000-0000-0000-000000000001','Iron','IR-1','SKU2',1000,900);
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000a';
select add_stock('30000000-0000-0000-0000-000000000002','2026-12-31',
 '[{"supplier_id":"40000000-0000-0000-0000-000000000001","qty":2,"unit_cost":500},{"supplier_id":"40000000-0000-0000-0000-000000000002","invoice_no":"B7","qty":3,"unit_cost":600,"serials":["I1"]}]');
select pg_temp.expect($q$select qty from stock_levels where product_id = '30000000-0000-0000-0000-000000000002'$q$, 5);
select pg_temp.expect($q$select count(*) from serial_units u join purchase_items i on i.id = u.purchase_item_id join purchases p on p.id = i.purchase_id where p.supplier_id = '40000000-0000-0000-0000-000000000002' and u.product_id = '30000000-0000-0000-0000-000000000002'$q$, 3);
-- one bad lot saves nothing
select pg_temp.denied($q$select add_stock('30000000-0000-0000-0000-000000000002','2026-12-31','[{"supplier_id":"40000000-0000-0000-0000-000000000001","qty":1,"unit_cost":1},{"supplier_id":"40000000-0000-0000-0000-000000000002","invoice_no":"B7","qty":1,"unit_cost":1}]')$q$);
select pg_temp.denied($q$select add_stock('30000000-0000-0000-0000-000000000002','2026-12-31','[{"supplier_id":"40000000-0000-0000-0000-000000000001","qty":1,"unit_cost":1,"serials":["X1","X2"]}]')$q$);
select pg_temp.expect($q$select qty from stock_levels where product_id = '30000000-0000-0000-0000-000000000002'$q$, 5);
-- several products in one purchase
select receive_purchase('40000000-0000-0000-0000-000000000001','INV9','2026-12-31','[{"product_id":"30000000-0000-0000-0000-000000000001","qty":4,"unit_cost":70000},{"product_id":"30000000-0000-0000-0000-000000000002","qty":1,"unit_cost":500}]');
select pg_temp.expect($q$select total::bigint from purchases where invoice_no = 'INV9'$q$, 280500);
-- take out by quantity, supplier and serial
select pg_temp.denied($q$select remove_units('30000000-0000-0000-0000-000000000002',4,'damaged','x','40000000-0000-0000-0000-000000000001')$q$);
select pg_temp.denied($q$select remove_units('30000000-0000-0000-0000-000000000002',0,'damaged','x')$q$);
select pg_temp.denied($q$select remove_units('30000000-0000-0000-0000-000000000002',1,'sold','x')$q$);
select remove_units('30000000-0000-0000-0000-000000000002',2,'damaged','broken','40000000-0000-0000-0000-000000000002');
select remove_units('30000000-0000-0000-0000-000000000002',1,'display','shelf',null,array['I1']);
select pg_temp.expect($q$select qty from stock_levels where product_id = '30000000-0000-0000-0000-000000000002'$q$, 3);
select pg_temp.expect($q$select count(*) from serial_units where status = 'display' and serial = 'I1'$q$, 1);
-- counted stock always equals the units
select pg_temp.expect($q$select count(*) from stock_levels l where l.qty <> (select count(*) from serial_units u where u.product_id = l.product_id and u.status = 'in_stock')$q$, 0);
-- salesman sells three units without serials; cost follows each unit's purchase
set test.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.denied($q$select remove_units('30000000-0000-0000-0000-000000000002',1,'damaged','x')$q$);
select pg_temp.denied($q$select add_stock('30000000-0000-0000-0000-000000000002','2026-12-31','[{"supplier_id":"40000000-0000-0000-0000-000000000001","qty":1,"unit_cost":1}]')$q$);
select pg_temp.denied($q$select create_sale(null,'[{"product_id":"30000000-0000-0000-0000-000000000002","qty":4,"unit_price":1000}]','[{"method":"cash","amount":4000}]')$q$);
select create_sale(null,'[{"product_id":"30000000-0000-0000-0000-000000000002","qty":3,"unit_price":1000}]','[{"method":"cash","amount":3000}]');
select pg_temp.expect($q$select (sales_overview()->'today'->>'total')::numeric::bigint$q$, 203000);
select pg_temp.expect($q$select count(*) where sales_overview()->'today'->>'profit' is null$q$, 1);
set test.uid = '00000000-0000-0000-0000-00000000000d';
select pg_temp.expect($q$select (sales_overview()->'half'->>'total')::numeric::bigint$q$, 0);
set test.uid = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect($q$select cost::bigint from sale_item_costs c join sale_items i on i.id = c.sale_item_id where i.qty = 3$q$, 1500);
select pg_temp.expect($q$select count(*) where (sales_overview()->'half'->>'total')::numeric = (select sum(total) from sales)
  and (sales_overview()->'half'->>'profit')::numeric = (select sum(taxable) from sales) - (select sum(cost) from sale_item_costs)
  and (select sum((x->>'sales')::numeric) from jsonb_array_elements(sales_overview()->'half'->'trend') x) = (select sum(total) from sales)
  and (select sum((x->>'sales')::numeric) from jsonb_array_elements(sales_overview()->'today'->'trend') x) = (select sum(total) from sales)$q$, 1);
reset role; reset test.uid; set role anon;
select pg_temp.denied('select sales_overview()');
reset role;

-- delivery dates
insert into deliveries(id, sale_id, address, due_on) select '50000000-0000-0000-0000-000000000001', id, 'x', current_date from sales limit 1;
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000a';
update deliveries set assigned_to = 'Amir';
select pg_temp.expect('select count(*) from deliveries where assigned_at is not null and out_at is null', 1);
update deliveries set status = 'out_for_delivery';
update deliveries set status = 'delivered';
select pg_temp.expect('select count(*) from deliveries where out_at is not null and delivered_at is not null and installed_at is null', 1);
update deliveries set status = 'out_for_delivery';
select pg_temp.expect('select count(*) from deliveries where out_at is not null and delivered_at is null', 1);
update deliveries set status = 'installed';
select pg_temp.expect('select count(*) from deliveries where delivered_at is not null and installed_at is not null', 1);
update deliveries set status = 'pending', assigned_to = null;
select pg_temp.expect('select count(*) from deliveries where num_nonnulls(assigned_at, out_at, delivered_at, installed_at, cancelled_at) = 0', 1);
set test.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.expect($q$with u as (update deliveries set status = 'delivered' returning 1) select count(*) from u$q$, 0);
reset role;

-- typed delivery times are kept; untyped ones are stamped
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000a';
update deliveries set assigned_to = 'Amir', assigned_at = '2026-12-01 10:00+05', status = 'delivered', out_at = '2026-12-01 11:00+05', delivered_at = '2026-12-01 12:00+05';
select pg_temp.expect($q$select count(*) from deliveries where assigned_at = '2026-12-01 10:00+05' and out_at = '2026-12-01 11:00+05' and delivered_at = '2026-12-01 12:00+05'$q$, 1);
update deliveries set delivered_at = '2026-12-02 12:00+05';
select pg_temp.expect($q$select count(*) from deliveries where delivered_at = '2026-12-02 12:00+05'$q$, 1);
update deliveries set status = 'pending', assigned_to = null;
select pg_temp.expect('select count(*) from deliveries where num_nonnulls(assigned_at, out_at, delivered_at) = 0', 1);

-- a supplier cannot be paid more than is owed (Second: 3 x 600 = 1800)
select pg_temp.denied($q$insert into supplier_payments(supplier_id, amount, method) values ('40000000-0000-0000-0000-000000000002', 1801, 'cash')$q$);
insert into supplier_payments(supplier_id, amount, method) values ('40000000-0000-0000-0000-000000000002', 1000, 'cash');
select pg_temp.denied($q$insert into supplier_payments(supplier_id, amount, method) values ('40000000-0000-0000-0000-000000000002', 801, 'cash')$q$);
select pg_temp.denied($q$update supplier_payments set amount = 1801$q$);
insert into supplier_payments(supplier_id, amount, method) values ('40000000-0000-0000-0000-000000000002', 800, 'cash');
select pg_temp.denied($q$insert into supplier_payments(supplier_id, amount, method) values ('40000000-0000-0000-0000-000000000002', 1, 'cash')$q$);
reset role;

-- branch manager: a login added by the admin, useless until the temporary password is changed
insert into auth.users values ('00000000-0000-0000-0000-00000000000e','m@t','x');
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.denied($q$select add_staff('00000000-0000-0000-0000-00000000000e','Me','manager')$q$);
select pg_temp.denied('select * from staff_list()');
select pg_temp.denied('select * from stock_arrivals()');
set test.uid = '00000000-0000-0000-0000-00000000000a';
select pg_temp.denied($q$select add_staff('00000000-0000-0000-0000-00000000000e','Boss','admin')$q$);
select add_staff('00000000-0000-0000-0000-00000000000e','Branch','manager');
select pg_temp.expect($q$select count(*) from staff_list() where email = 'm@t' and must_change_password$q$, 1);
select pg_temp.expect($q$select count(*) from audit_log where action = 'INSERT' and table_name = 'profiles'$q$, 1);
set test.uid = '00000000-0000-0000-0000-00000000000e';
select pg_temp.expect('select count(*) from products', 0);
select pg_temp.denied('select * from stock_arrivals()');
reset role; update auth.users set encrypted_password = 'y' where email = 'm@t';
insert into expenses(category, amount, method) values ('rent', 1, 'cash');
-- never suppliers, purchase prices or profit
set role authenticated;
select pg_temp.expect('select count(*) from suppliers', 0);
select pg_temp.expect('select count(*) from purchases', 0);
select pg_temp.expect('select count(*) from purchase_items', 0);
select pg_temp.expect('select count(*) from supplier_payments', 0);
select pg_temp.expect('select count(*) from product_costs', 0);
select pg_temp.expect('select count(*) from sale_item_costs', 0);
select pg_temp.expect('select count(*) from audit_log', 0);
select pg_temp.expect($q$select count(*) from jsonb_each(sales_overview()) x where x.value->>'profit' is not null$q$, 0);
select pg_temp.denied($q$insert into suppliers(name) values ('x')$q$);
select pg_temp.denied($q$insert into product_costs values ('30000000-0000-0000-0000-000000000001', 1) on conflict (product_id) do update set purchase_price = 1$q$);
select pg_temp.denied($q$insert into supplier_payments(supplier_id, amount, method) values ('40000000-0000-0000-0000-000000000001', 1, 'cash')$q$);
select pg_temp.denied($q$select receive_purchase('40000000-0000-0000-0000-000000000001','M1','2026-12-31','[{"product_id":"30000000-0000-0000-0000-000000000001","qty":1,"unit_cost":1}]')$q$);
select pg_temp.denied($q$select add_stock('30000000-0000-0000-0000-000000000001','2026-12-31','[{"supplier_id":"40000000-0000-0000-0000-000000000001","qty":1,"unit_cost":1}]')$q$);
select pg_temp.denied($q$select remove_units('30000000-0000-0000-0000-000000000001',1,'returned_to_supplier','x')$q$);
select pg_temp.denied($q$select remove_units('30000000-0000-0000-0000-000000000001',1,'damaged','x','40000000-0000-0000-0000-000000000001')$q$);
select pg_temp.denied('select * from staff_list()');
select pg_temp.denied($q$select add_staff('00000000-0000-0000-0000-00000000000e','Me','manager')$q$);
select pg_temp.denied('select remove_demo_data()');
select pg_temp.expect($q$with u as (update profiles set role = 'admin' returning 1) select count(*) from u$q$, 0);
-- but the rest of the shop
select pg_temp.expect($q$select count(*) where (select count(*) from sales) > 2 and (sales_overview()->'half'->>'total')::numeric = (select sum(total) from sales)$q$, 1);
select pg_temp.expect($q$select pieces from stock_arrivals('30000000-0000-0000-0000-000000000002')$q$, 6);
select pg_temp.expect($q$select count(*) from stock_movements where kind = 'purchase' and product_id = '30000000-0000-0000-0000-000000000002'$q$, 4);
select remove_units('30000000-0000-0000-0000-000000000001',1,'damaged','dent');
select create_sale(null,'[{"product_id":"30000000-0000-0000-0000-000000000001","qty":1,"unit_price":100000}]','[{"method":"cash","amount":100000}]');
select pg_temp.expect($q$with u as (update deliveries set assigned_to = 'Amir' returning 1) select count(*) from u$q$, 1);
select pg_temp.expect('select count(*) from expenses', 1);
-- switched off by the admin: nothing at all, straight away
set test.uid = '00000000-0000-0000-0000-00000000000a';
update profiles set active = false where id = '00000000-0000-0000-0000-00000000000e';
select pg_temp.expect('select count(*) from suppliers', 2);
set test.uid = '00000000-0000-0000-0000-00000000000e';
select pg_temp.expect('select count(*) from sales', 0);
select pg_temp.denied('select sales_overview()');
reset role;
\i migrations/0009_branch_manager.sql
