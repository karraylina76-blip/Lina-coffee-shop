-- =====================================================================
--  LINA coffee shop, update v2: French/DT, location, store info, rules.
--  Run ONCE in the Supabase SQL Editor (after hardening.sql if you run it).
-- =====================================================================

-- 1. Client location saved on the profile + contact name for the shop
alter table public.profiles
  add column if not exists latitude  numeric(9,6) check (latitude  between -90  and 90),
  add column if not exists longitude numeric(9,6) check (longitude between -180 and 180);
alter table public.store_settings add column if not exists contact_name text;

-- 2. New sign-ups copy their chosen location into their profile
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare lat numeric; lng numeric;
begin
  begin
    lat := (new.raw_user_meta_data ->> 'latitude')::numeric;
    lng := (new.raw_user_meta_data ->> 'longitude')::numeric;
  exception when others then lat := null; lng := null;
  end;
  insert into public.profiles (id, email, full_name, phone, latitude, longitude)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name',
          coalesce(new.phone, new.raw_user_meta_data ->> 'phone'), lat, lng)
  on conflict (id) do nothing;
  return new;
end $$;

-- 3. Server-side rules (same as the website): name without digits, phone = 8 digits, cash only
alter table public.profiles drop constraint if exists profiles_limits;
alter table public.profiles add constraint profiles_limits check (
  (full_name is null or (full_name !~ '[0-9]' and char_length(full_name) between 2 and 100))
  and (phone is null or phone = '' or phone ~ '^[0-9]{8}$')) not valid;

alter table public.customer_addresses drop constraint if exists addresses_limits;
alter table public.customer_addresses add constraint addresses_limits check (
  char_length(label) <= 30
  and char_length(recipient_name) between 2 and 100 and recipient_name !~ '[0-9]'
  and phone ~ '^[0-9]{8}$'
  and char_length(address_line) between 3 and 200
  and char_length(coalesce(delivery_notes, '')) <= 500) not valid;

alter table public.orders drop constraint if exists orders_limits;
alter table public.orders add constraint orders_limits check (
  char_length(customer_name) between 2 and 100 and customer_name !~ '[0-9]'
  and customer_phone ~ '^[0-9]{8}$'
  and char_length(delivery_address) between 3 and 200
  and char_length(coalesce(delivery_notes, '')) <= 500) not valid;

alter table public.orders drop constraint if exists orders_cash_only;
alter table public.orders add constraint orders_cash_only check (payment_method = 'cash_on_delivery') not valid;

-- 4. Shop information and opening hours
update public.store_settings set
  currency = 'TND', timezone = 'Africa/Tunis',
  country = 'Tunisie', city = 'Sfax', address_line = 'Poudrière 2', postal_code = null,
  latitude = null, longitude = null,                      -- remove the sample coordinates
  google_maps_url = 'https://maps.app.goo.gl/sqP3cKUcwZ2wn6Y78?g_st=ic',
  contact_name = 'Chokri Karray', phone = '92 182 365'
where id = 1;

update public.working_hours set is_closed = false, open_time = '06:00', close_time = '17:00'
 where day_of_week between 1 and 6;                       -- Lundi à Samedi
update public.working_hours set is_closed = true, open_time = null, close_time = null
 where day_of_week = 0;                                   -- Dimanche
