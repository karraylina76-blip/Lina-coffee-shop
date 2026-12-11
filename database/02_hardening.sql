-- =====================================================================
--  LINA coffee shop: database hardening. Run ONCE in the Supabase SQL Editor.
--  (Constraints are NOT VALID so old rows never block it; all new data is checked.)
-- =====================================================================

-- 1. Size and format limits, enforced by the database itself
alter table public.profiles drop constraint if exists profiles_limits;
alter table public.profiles add constraint profiles_limits check (
  char_length(coalesce(full_name, '')) <= 100
  and (phone is null or phone = '' or phone ~ '^[0-9+() .-]{5,30}$')) not valid;

alter table public.customer_addresses drop constraint if exists addresses_limits;
alter table public.customer_addresses add constraint addresses_limits check (
  char_length(label) <= 30
  and char_length(recipient_name) between 1 and 100
  and phone ~ '^[0-9+() .-]{5,30}$'
  and char_length(address_line) between 3 and 200
  and char_length(coalesce(city, '')) <= 100
  and char_length(coalesce(postal_code, '')) <= 20
  and char_length(coalesce(delivery_notes, '')) <= 500) not valid;

alter table public.orders drop constraint if exists orders_limits;
alter table public.orders add constraint orders_limits check (
  char_length(customer_name) between 1 and 100
  and customer_phone ~ '^[0-9+() .-]{5,30}$'
  and char_length(delivery_address) between 3 and 200
  and char_length(coalesce(delivery_city, '')) <= 100
  and char_length(coalesce(delivery_postal_code, '')) <= 20
  and char_length(coalesce(delivery_notes, '')) <= 500) not valid;

alter table public.custom_boxes drop constraint if exists custom_boxes_limits;
alter table public.custom_boxes add constraint custom_boxes_limits check (
  char_length(coalesce(name, '')) <= 40) not valid;

-- 2. Anti-abuse limits (adjust the numbers if you like)
create or replace function public.orders_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null then
    if (select count(*) from public.orders
         where user_id = new.user_id and status = 'pending') >= 5 then
      raise exception 'You already have 5 orders waiting. Please wait until they are handled.';
    end if;
    if (select count(*) from public.orders
         where user_id = new.user_id and created_at > now() - interval '1 hour') >= 10 then
      raise exception 'Too many orders in the last hour. Please try again later.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_orders_rate_limit on public.orders;
create trigger trg_orders_rate_limit before insert on public.orders
  for each row execute function public.orders_rate_limit();

create or replace function public.custom_boxes_cap()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.custom_boxes
       where user_id = new.user_id and ordered_at is null) >= 20 then
    raise exception 'You have too many unfinished custom boxes. Please order or delete some first.';
  end if;
  return new;
end $$;
drop trigger if exists trg_custom_boxes_cap on public.custom_boxes;
create trigger trg_custom_boxes_cap before insert on public.custom_boxes
  for each row execute function public.custom_boxes_cap();

create or replace function public.addresses_cap()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.customer_addresses where user_id = new.user_id) >= 10 then
    raise exception 'You can save up to 10 addresses.';
  end if;
  return new;
end $$;
drop trigger if exists trg_addresses_cap on public.customer_addresses;
create trigger trg_addresses_cap before insert on public.customer_addresses
  for each row execute function public.addresses_cap();

-- 3. Clean-up flagged by Supabase's security advisor
alter function public.set_updated_at() set search_path = public;
