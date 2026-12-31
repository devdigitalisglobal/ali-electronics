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
