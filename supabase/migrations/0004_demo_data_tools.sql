-- One-click removal of demo data. Admin only. Fails safely if real records use a demo product.
create function public.remove_demo_data() returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.app_role() is distinct from 'admin' then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.sales where is_demo;
  delete from public.stock_movements where product_id in (select id from public.products where is_demo);
  delete from public.serial_units where product_id in (select id from public.products where is_demo);
  delete from public.purchases where is_demo;
  delete from public.supplier_payments where is_demo;
  delete from public.products where is_demo;
  delete from public.suppliers where is_demo;
  delete from public.customers where is_demo;
  delete from public.expenses where is_demo;
  delete from public.cash_days where is_demo;
  delete from public.brands b where is_demo and not exists (select 1 from public.products p where p.brand_id = b.id);
  delete from public.categories c where is_demo and not exists (select 1 from public.products p where p.category_id = c.id);
end $$;
revoke execute on function public.remove_demo_data() from public, anon;
grant execute on function public.remove_demo_data() to authenticated;
