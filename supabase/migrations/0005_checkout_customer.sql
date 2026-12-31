alter table public.customers add column email text;

-- Saves the buyer and the bill together: if the sale fails, no customer is left behind.
-- Runs as the caller, so RLS applies to the customer rows.
create function public.checkout(p_customer jsonb, p_items jsonb, p_payments jsonb, p_delivery jsonb default null)
returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid; v_name text := trim(coalesce(p_customer->>'name','')); v_phone text := trim(coalesce(p_customer->>'phone',''));
  v_address text := trim(coalesce(p_customer->>'address','')); v_email text := nullif(trim(coalesce(p_customer->>'email','')), '');
begin
  if v_name = '' or v_phone = '' or v_address = '' then raise exception 'Customer name, phone and address are required'; end if;
  -- Same phone and same name means a returning customer.
  select id into v_id from public.customers where phone = v_phone and lower(name) = lower(v_name) limit 1;
  if v_id is null then
    insert into public.customers(name, phone, address, email) values (v_name, v_phone, v_address, v_email) returning id into v_id;
  else
    update public.customers set address = v_address, email = coalesce(v_email, email) where id = v_id;
  end if;
  return public.create_sale(v_id, p_items, p_payments, p_delivery);
end $$;
revoke execute on function public.checkout(jsonb,jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.checkout(jsonb,jsonb,jsonb,jsonb) to authenticated;
