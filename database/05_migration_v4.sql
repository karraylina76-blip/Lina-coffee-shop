-- =====================================================================
--  LINA coffee shop, update v4: security audit + editing a pending order.
--  Run ONCE in the Supabase SQL Editor, after 04_migration_v3.sql.
-- =====================================================================

-- 1. AUDIT FIX: visitors who are not signed in can no longer call any database function.
--    (Signed-in customers keep access. The functions check the role themselves.)
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

-- 2. AUDIT FIX: extra checks the server enforces even if someone bypasses the website
alter table public.orders drop constraint if exists orders_geo_ok;
alter table public.orders add constraint orders_geo_ok check (
  (delivery_latitude  is null or delivery_latitude  between -90  and 90) and
  (delivery_longitude is null or delivery_longitude between -180 and 180)) not valid;
alter table public.order_items drop constraint if exists order_items_qty_ok;
alter table public.order_items add constraint order_items_qty_ok check (quantity between 1 and 50) not valid;
alter table public.custom_box_items drop constraint if exists custom_box_items_qty_ok;
alter table public.custom_box_items add constraint custom_box_items_qty_ok check (quantity between 1 and 50) not valid;

-- 3. AUDIT FIX: sign-up never fails because of odd data; bad values are simply not stored
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare lat numeric; lng numeric; nm text; ph text;
begin
  nm := left(trim(new.raw_user_meta_data ->> 'full_name'), 100);
  if nm is null or char_length(nm) < 2 or nm ~ '[0-9]' then nm := null; end if;
  ph := new.raw_user_meta_data ->> 'phone';
  if ph is null or ph !~ '^[0-9]{8}$' then ph := null; end if;
  begin
    lat := (new.raw_user_meta_data ->> 'latitude')::numeric;
    lng := (new.raw_user_meta_data ->> 'longitude')::numeric;
    if lat not between -90 and 90 or lng not between -180 and 180 then lat := null; lng := null; end if;
  exception when others then lat := null; lng := null;
  end;
  insert into public.profiles (id, email, full_name, phone, latitude, longitude)
  values (new.id, new.email, nm, ph, lat, lng)
  on conflict (id) do nothing;
  return new;
end $$;

-- 4. A customer edits their order while it is still "pending".
--    Prices are re-read from the catalog; custom boxes can be kept or removed, not rebuilt.
create or replace function public.edit_pending_order(p_order_id uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders%rowtype;
  s public.store_settings%rowtype;
  e jsonb; v_type text; v_ref uuid; v_qty integer;
  a public.articles%rowtype; b public.boxes%rowtype;
  v_details jsonb; v_sub numeric(10,3); v_fee numeric(10,3);
  v_keep uuid[] := '{}';
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;

  select * into v_order from public.orders where id = p_order_id and user_id = v_uid for update; -- locks the order
  if not found or v_order.status <> 'pending' then
    raise exception 'Only your own pending orders can be edited';
  end if;
  if not public.is_active_customer() then
    raise exception 'Your account is suspended. Please contact the shop.' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'The order must contain at least one item';
  end if;
  select * into s from public.store_settings where id = 1;

  for e in select * from jsonb_array_elements(p_items) loop
    if e ->> 'type' = 'custom_box' then v_keep := v_keep || (e ->> 'id')::uuid; end if;
  end loop;

  -- removed custom boxes become editable drafts again
  update public.custom_boxes set ordered_at = null
   where id in (select custom_box_id from public.order_items
                 where order_id = p_order_id and item_type = 'custom_box'
                   and coalesce(custom_box_id <> all(v_keep), true));
  delete from public.order_items
   where order_id = p_order_id
     and (item_type <> 'custom_box' or coalesce(custom_box_id <> all(v_keep), true));

  for e in select * from jsonb_array_elements(p_items) loop
    v_type := e ->> 'type';
    if v_type = 'custom_box' then continue; end if;
    v_ref := (e ->> 'id')::uuid;
    v_qty := coalesce((e ->> 'quantity')::integer, 1);
    if v_qty < 1 or v_qty > 50 then raise exception 'Invalid quantity'; end if;

    if v_type = 'article' then
      select * into a from public.articles where id = v_ref and is_available;
      if not found then raise exception 'An article in your order is no longer available'; end if;
      insert into public.order_items (order_id, item_type, article_id, item_name, unit_price, quantity)
      values (p_order_id, 'article', a.id, a.name, a.price, v_qty);
    elsif v_type = 'box' then
      select * into b from public.boxes where id = v_ref and is_available;
      if not found then raise exception 'A box in your order is no longer available'; end if;
      select jsonb_agg(jsonb_build_object('name', ar.name, 'quantity', bi.quantity) order by ar.name) into v_details
        from public.box_items bi join public.articles ar on ar.id = bi.article_id where bi.box_id = b.id;
      insert into public.order_items (order_id, item_type, box_id, item_name, details, unit_price, quantity)
      values (p_order_id, 'box', b.id, b.name, v_details, b.price, v_qty);
    else
      raise exception 'Unknown item type: %', v_type;
    end if;
  end loop;

  if not exists (select 1 from public.order_items where order_id = p_order_id) then
    raise exception 'The order must contain at least one item';
  end if;

  select subtotal into v_sub from public.orders where id = p_order_id;
  if s.min_order_amount > 0 and v_sub < s.min_order_amount then
    raise exception 'Minimum order amount is %', s.min_order_amount;
  end if;
  v_fee := coalesce(s.delivery_fee, 0);
  if s.free_delivery_threshold is not null and v_sub >= s.free_delivery_threshold then v_fee := 0; end if;
  update public.orders set delivery_fee = v_fee where id = p_order_id; -- the total is recalculated by a trigger
end $$;

revoke all on function public.edit_pending_order(uuid, jsonb) from public, anon;
grant execute on function public.edit_pending_order(uuid, jsonb) to authenticated;
