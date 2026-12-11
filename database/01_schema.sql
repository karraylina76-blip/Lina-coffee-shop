-- =====================================================================
--  COFFEE SHOP WEB APP : PostgreSQL / Supabase schema
--  Run once in the Supabase SQL editor (fresh project).
--  Sections:
--    1. Enums
--    2. Tables
--    3. Indexes
--    4. Helper functions
--    5. Triggers (timestamps, totals, price snapshots, order history)
--    6. Business RPCs (create_order, cancel_my_order, price preview)
--    7. Analytics (views + admin_sales_report)
--    8. Row Level Security
--    9. Realtime + grants
--   10. Seed data
--  Money columns are numeric(10,3). Change currency/timezone in
--  store_settings to match your shop (the analytics use that timezone).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ENUMS
-- ---------------------------------------------------------------------
create type public.user_role      as enum ('customer', 'admin');
create type public.account_status as enum ('active', 'suspended');
create type public.order_status   as enum ('pending', 'preparing', 'out_for_delivery', 'delivered', 'cancelled');
create type public.order_item_type as enum ('article', 'box', 'custom_box');
create type public.payment_method as enum ('cash_on_delivery', 'online');

-- ---------------------------------------------------------------------
-- 2. TABLES
-- ---------------------------------------------------------------------

-- 2.1 Profiles (1-to-1 with auth.users, created automatically by trigger)
create table public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  full_name        text,
  email            text,
  phone            text,
  role             public.user_role      not null default 'customer',
  status           public.account_status not null default 'active',
  suspended_reason text,
  suspended_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- 2.2 Saved delivery coordinates ("coordonnees")
create table public.customer_addresses (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  label          text not null default 'Home',
  recipient_name text not null,
  phone          text not null,
  address_line   text not null,
  city           text,
  postal_code    text,
  latitude       numeric(9,6) check (latitude  between -90  and 90),
  longitude      numeric(9,6) check (longitude between -180 and 180),
  delivery_notes text,
  is_default     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
-- at most one default address per customer
create unique index uq_customer_default_address
  on public.customer_addresses(user_id) where is_default;

-- 2.3 Store settings (singleton row, id = 1)
create table public.store_settings (
  id                      smallint primary key default 1 check (id = 1),
  shop_name               text not null,
  tagline                 text,
  description             text,
  address_line            text,
  city                    text,
  postal_code             text,
  country                 text,
  latitude                numeric(9,6) check (latitude  between -90  and 90),
  longitude               numeric(9,6) check (longitude between -180 and 180),
  google_maps_url         text,
  phone                   text,
  email                   text,
  instagram_url           text,
  facebook_url            text,
  currency                char(3) not null default 'EUR',
  timezone                text    not null default 'UTC',   -- e.g. 'Europe/Paris'
  delivery_fee            numeric(10,3) not null default 0 check (delivery_fee >= 0),
  free_delivery_threshold numeric(10,3) check (free_delivery_threshold >= 0),
  min_order_amount        numeric(10,3) not null default 0 check (min_order_amount >= 0),
  accepting_orders        boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- 2.4 Working hours (one row per weekday; 0 = Sunday ... 6 = Saturday)
-- close_time < open_time means the shop closes after midnight.
create table public.working_hours (
  id          uuid primary key default gen_random_uuid(),
  day_of_week smallint not null unique check (day_of_week between 0 and 6),
  open_time   time,
  close_time  time,
  is_closed   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (is_closed or (open_time is not null and close_time is not null))
);

-- 2.5 Catalog
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  description text,
  image_url   text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.articles (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete restrict,
  name         text not null,
  slug         text not null unique,
  description  text,
  image_url    text,
  price        numeric(10,3) not null check (price >= 0),
  is_available boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 2.6 Pre-made boxes
create table public.boxes (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  slug         text not null unique,
  description  text,
  image_url    text,
  price        numeric(10,3) not null check (price >= 0),
  is_available boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.box_items (
  box_id     uuid not null references public.boxes(id)    on delete cascade,
  article_id uuid not null references public.articles(id) on delete restrict,
  quantity   integer not null default 1 check (quantity > 0),
  primary key (box_id, article_id)
);

-- 2.7 Custom box rules / sizes ("Compose your own box")
create table public.box_sizes (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  image_url    text,
  base_price   numeric(10,3) not null default 0 check (base_price >= 0),  -- packaging
  min_items    integer not null default 1 check (min_items >= 0),
  max_items    integer not null check (max_items > 0),
  is_available boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (max_items >= min_items)
);

-- Optional restriction: if a box size has rows here, only these categories
-- are allowed inside it. No rows = every category allowed.
create table public.box_size_categories (
  box_size_id uuid not null references public.box_sizes(id)  on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (box_size_id, category_id)
);

-- 2.8 Custom boxes built by customers (drafts until ordered)
create table public.custom_boxes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.profiles(id) on delete set null,
  box_size_id   uuid not null references public.box_sizes(id) on delete restrict,
  box_size_name text not null,                                  -- snapshot
  name          text,                                           -- e.g. "Birthday box"
  base_price    numeric(10,3) not null check (base_price >= 0), -- snapshot
  items_total   numeric(10,3) not null default 0 check (items_total >= 0),
  total_price   numeric(10,3) not null default 0 check (total_price >= 0),
  ordered_at    timestamptz,                                    -- locked once ordered
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.custom_box_items (
  id            uuid primary key default gen_random_uuid(),
  custom_box_id uuid not null references public.custom_boxes(id) on delete cascade,
  article_id    uuid references public.articles(id) on delete set null,
  article_name  text not null,                                  -- snapshot
  unit_price    numeric(10,3) not null check (unit_price >= 0), -- snapshot
  quantity      integer not null check (quantity > 0),
  line_total    numeric(10,3) generated always as (unit_price * quantity) stored,
  created_at    timestamptz not null default now(),
  unique (custom_box_id, article_id)
);

-- 2.9 Orders
create table public.orders (
  id                   uuid primary key default gen_random_uuid(),
  order_number         bigint generated always as identity (start with 1001) unique,
  user_id              uuid references public.profiles(id) on delete set null,
  status               public.order_status   not null default 'pending',
  payment_method       public.payment_method not null default 'cash_on_delivery',
  -- delivery coordinates, copied at order time (snapshot)
  customer_name        text not null,
  customer_phone       text not null,
  customer_email       text,
  delivery_address     text not null,
  delivery_city        text,
  delivery_postal_code text,
  delivery_latitude    numeric(9,6),
  delivery_longitude   numeric(9,6),
  delivery_notes       text,
  -- money (maintained by triggers)
  subtotal             numeric(10,3) not null default 0 check (subtotal >= 0),
  delivery_fee         numeric(10,3) not null default 0 check (delivery_fee >= 0),
  total_amount         numeric(10,3) not null default 0 check (total_amount >= 0),
  -- lifecycle
  cancel_reason        text,
  delivered_at         timestamptz,
  cancelled_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  item_type     public.order_item_type not null,
  article_id    uuid references public.articles(id)     on delete set null,
  box_id        uuid references public.boxes(id)        on delete set null,
  custom_box_id uuid references public.custom_boxes(id) on delete restrict,
  item_name     text not null,                                  -- snapshot
  details       jsonb,                                          -- snapshot of box contents
  unit_price    numeric(10,3) not null check (unit_price >= 0), -- snapshot
  quantity      integer not null check (quantity > 0),
  line_total    numeric(10,3) generated always as (unit_price * quantity) stored,
  created_at    timestamptz not null default now(),
  -- a row may only point to the kind of item it claims to be
  -- (the reference itself may become NULL if the catalog item is deleted later)
  check (
    (item_type = 'article'    and box_id is null     and custom_box_id is null) or
    (item_type = 'box'        and article_id is null and custom_box_id is null) or
    (item_type = 'custom_box' and article_id is null and box_id is null)
  )
);

create table public.order_status_history (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  old_status public.order_status,
  new_status public.order_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. INDEXES
-- ---------------------------------------------------------------------
create index idx_addresses_user       on public.customer_addresses(user_id);
create index idx_articles_category    on public.articles(category_id);
create index idx_articles_available   on public.articles(is_available);
create index idx_box_items_article    on public.box_items(article_id);
create index idx_custom_boxes_user    on public.custom_boxes(user_id);
create index idx_custom_box_items_box on public.custom_box_items(custom_box_id);
create index idx_orders_user          on public.orders(user_id, created_at desc);
create index idx_orders_status        on public.orders(status, created_at desc);
create index idx_orders_created       on public.orders(created_at);
create index idx_order_items_order    on public.order_items(order_id);
create index idx_order_items_custom   on public.order_items(custom_box_id);
create index idx_status_history_order on public.order_status_history(order_id);

-- ---------------------------------------------------------------------
-- 4. HELPER FUNCTIONS
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

create or replace function public.is_active_customer()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'active'
  );
$$;

create or replace function public.store_tz()
returns text language sql stable set search_path = public as $$
  select coalesce((select timezone from public.store_settings where id = 1), 'UTC');
$$;

-- ---------------------------------------------------------------------
-- 5. TRIGGERS
-- ---------------------------------------------------------------------

-- 5.1 updated_at on every table that has it
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','customer_addresses','store_settings','working_hours','categories',
    'articles','boxes','box_sizes','custom_boxes','orders'
  ] loop
    execute format(
      'create trigger trg_%1$s_updated_at before update on public.%1$I
         for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- 5.2 Auto-create a profile when someone signs up (always role = customer)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone')
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5.3 Customers cannot promote themselves or un-suspend themselves
create or replace function public.protect_profile_privileged_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.suspended_reason is distinct from old.suspended_reason
       or new.suspended_at is distinct from old.suspended_at
       or new.email is distinct from old.email then
      raise exception 'You are not allowed to change role, status or email'
        using errcode = '42501';
    end if;
  end if;

  if new.status = 'suspended' and old.status <> 'suspended' then
    new.suspended_at := now();
  elsif new.status = 'active' and old.status <> 'active' then
    new.suspended_at := null;
    new.suspended_reason := null;
  end if;
  return new;
end $$;

create trigger trg_profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();

-- 5.4 Only one default address per user: demote the others automatically
create or replace function public.address_single_default()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_default then
    update public.customer_addresses
       set is_default = false
     where user_id = new.user_id and id <> new.id and is_default;
  end if;
  return new;
end $$;

create trigger trg_address_single_default
  before insert or update of is_default on public.customer_addresses
  for each row execute function public.address_single_default();

-- 5.5 Custom boxes: snapshot size name / base price, lock after ordering
create or replace function public.custom_boxes_before_write()
returns trigger language plpgsql set search_path = public as $$
declare v_size public.box_sizes%rowtype;
begin
  if tg_op = 'INSERT' then
    if current_user in ('authenticated', 'anon') and not public.is_admin() then
      new.user_id := auth.uid();
    end if;
    select * into v_size from public.box_sizes where id = new.box_size_id;
    if not found or not v_size.is_available then
      raise exception 'This box size is not available';
    end if;
    new.box_size_name := v_size.name;
    new.base_price    := v_size.base_price;
    new.items_total   := 0;
    new.ordered_at    := null;
  else
    if current_user in ('authenticated', 'anon') and not public.is_admin() then
      if old.ordered_at is not null then
        raise exception 'This custom box has already been ordered';
      end if;
      -- customers may only rename their draft
      new.user_id       := old.user_id;
      new.box_size_id   := old.box_size_id;
      new.box_size_name := old.box_size_name;
      new.base_price    := old.base_price;
      new.items_total   := old.items_total;
      new.ordered_at    := old.ordered_at;
    end if;
  end if;
  new.total_price := new.base_price + new.items_total;
  return new;
end $$;

create trigger trg_custom_boxes_before_write
  before insert or update on public.custom_boxes
  for each row execute function public.custom_boxes_before_write();

-- 5.6 Custom box items: validate rules, refresh price snapshot from catalog
create or replace function public.custom_box_items_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_box    public.custom_boxes%rowtype;
  v_size   public.box_sizes%rowtype;
  v_art    public.articles%rowtype;
  v_others integer;
begin
  if tg_op = 'DELETE' then
    select * into v_box from public.custom_boxes where id = old.custom_box_id;
    if found and v_box.ordered_at is not null then
      raise exception 'This custom box has already been ordered and cannot be modified';
    end if;
    return old;
  end if;

  -- system action: article deleted from catalog (ON DELETE SET NULL) -> keep snapshot
  if tg_op = 'UPDATE' and new.article_id is null and old.article_id is not null then
    return new;
  end if;

  select * into v_box from public.custom_boxes where id = new.custom_box_id;
  if not found then raise exception 'Custom box not found'; end if;
  if v_box.ordered_at is not null then
    raise exception 'This custom box has already been ordered and cannot be modified';
  end if;
  if new.article_id is null then raise exception 'An article is required'; end if;

  select * into v_art from public.articles where id = new.article_id;
  if not found or not v_art.is_available then
    raise exception 'This article is not available any more';
  end if;

  select * into v_size from public.box_sizes where id = v_box.box_size_id;

  if exists (select 1 from public.box_size_categories where box_size_id = v_size.id)
     and not exists (select 1 from public.box_size_categories
                      where box_size_id = v_size.id and category_id = v_art.category_id) then
    raise exception 'Article "%" is not allowed in a "%" box', v_art.name, v_size.name;
  end if;

  select coalesce(sum(quantity), 0) into v_others
    from public.custom_box_items
   where custom_box_id = new.custom_box_id
     and (tg_op = 'INSERT' or id <> new.id);

  if v_others + new.quantity > v_size.max_items then
    raise exception 'A "%" box holds at most % items', v_size.name, v_size.max_items;
  end if;

  -- the client never decides prices: always read them from the catalog
  new.article_name := v_art.name;
  new.unit_price   := v_art.price;
  return new;
end $$;

create trigger trg_custom_box_items_before_write
  before insert or update or delete on public.custom_box_items
  for each row execute function public.custom_box_items_before_write();

-- 5.7 Custom box total = base_price + sum(items)
create or replace function public.custom_box_items_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_box uuid;
begin
  if tg_op = 'DELETE' then v_box := old.custom_box_id; else v_box := new.custom_box_id; end if;
  if tg_op = 'UPDATE' and old.line_total is not distinct from new.line_total then
    return null;
  end if;
  update public.custom_boxes
     set items_total = coalesce((select sum(line_total)
                                   from public.custom_box_items
                                  where custom_box_id = v_box), 0)
   where id = v_box;
  return null;
end $$;

create trigger trg_custom_box_items_after_write
  after insert or update or delete on public.custom_box_items
  for each row execute function public.custom_box_items_after_write();

-- 5.8 Order totals: subtotal from items, total = subtotal + delivery fee
create or replace function public.order_items_recompute_totals()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  if tg_op = 'DELETE' then v_order := old.order_id; else v_order := new.order_id; end if;
  if tg_op = 'UPDATE' and old.line_total is not distinct from new.line_total then
    return null;
  end if;
  update public.orders
     set subtotal = coalesce((select sum(line_total)
                                from public.order_items
                               where order_id = v_order), 0)
   where id = v_order;
  return null;
end $$;

create trigger trg_order_items_totals
  after insert or update or delete on public.order_items
  for each row execute function public.order_items_recompute_totals();

create or replace function public.orders_before_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    -- delivered / cancelled are final (remove this block if you want to allow corrections)
    if old.status in ('delivered', 'cancelled') and new.status is distinct from old.status then
      raise exception 'Order #% is % and can no longer change status',
        old.order_number, old.status;
    end if;
    if new.status is distinct from old.status then
      if new.status = 'delivered' then new.delivered_at := now(); end if;
      if new.status = 'cancelled' then new.cancelled_at := now(); end if;
    end if;
  end if;
  new.total_amount := new.subtotal + new.delivery_fee;
  return new;
end $$;

create trigger trg_orders_before_write
  before insert or update on public.orders
  for each row execute function public.orders_before_write();

-- 5.9 Status history
create or replace function public.orders_log_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history(order_id, old_status, new_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.order_status_history(order_id, old_status, new_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return null;
end $$;

create trigger trg_orders_log_status
  after insert or update of status on public.orders
  for each row execute function public.orders_log_status();

-- ---------------------------------------------------------------------
-- 6. BUSINESS RPCs
-- ---------------------------------------------------------------------

-- 6.1 Live price preview for the box builder (no draft needed)
-- p_items: [{"article_id": "<uuid>", "quantity": 2}, ...]
create or replace function public.preview_custom_box_price(p_box_size_id uuid, p_items jsonb)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  v_size  public.box_sizes%rowtype;
  v_total numeric;
  v_count integer;
begin
  select * into v_size from public.box_sizes where id = p_box_size_id;
  if not found then raise exception 'Unknown box size'; end if;

  select coalesce(sum(a.price * e.qty), 0), coalesce(sum(e.qty), 0)
    into v_total, v_count
    from (select (x ->> 'article_id')::uuid as article_id,
                 (x ->> 'quantity')::integer as qty
            from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) x) e
    join public.articles a on a.id = e.article_id and a.is_available;

  return jsonb_build_object(
    'base_price',  v_size.base_price,
    'items_total', v_total,
    'total_price', v_size.base_price + v_total,
    'item_count',  v_count,
    'min_items',   v_size.min_items,
    'max_items',   v_size.max_items,
    'is_valid',    v_count between v_size.min_items and v_size.max_items
  );
end $$;

-- 6.2 Place an order. Prices are ALWAYS read server-side from the catalog.
-- p_items: [
--   {"type":"article",    "id":"<article uuid>",    "quantity":2},
--   {"type":"box",        "id":"<box uuid>",        "quantity":1},
--   {"type":"custom_box", "id":"<custom_box uuid>", "quantity":1}
-- ]
create or replace function public.create_order(
  p_items                jsonb,
  p_customer_name        text,
  p_customer_phone       text,
  p_delivery_address     text,
  p_delivery_city        text    default null,
  p_delivery_postal_code text    default null,
  p_delivery_latitude    numeric default null,
  p_delivery_longitude   numeric default null,
  p_delivery_notes       text    default null,
  p_payment_method       public.payment_method default 'cash_on_delivery'
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := auth.uid();
  v_profile  public.profiles%rowtype;
  v_settings public.store_settings%rowtype;
  v_order    uuid;
  v_elem     jsonb;
  v_type     text;
  v_ref      uuid;
  v_qty      integer;
  v_art      public.articles%rowtype;
  v_box      public.boxes%rowtype;
  v_cbox     public.custom_boxes%rowtype;
  v_details  jsonb;
  v_count    integer;
  v_subtotal numeric(10,3);
  v_fee      numeric(10,3);
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found or v_profile.status <> 'active' then
    raise exception 'Your account is suspended. Please contact the shop.' using errcode = '42501';
  end if;

  select * into v_settings from public.store_settings where id = 1;
  if found and not v_settings.accepting_orders then
    raise exception 'The shop is not accepting orders right now';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'The order must contain at least one item';
  end if;
  if coalesce(trim(p_customer_name), '') = '' or coalesce(trim(p_customer_phone), '') = ''
     or coalesce(trim(p_delivery_address), '') = '' then
    raise exception 'Name, phone and delivery address are required';
  end if;

  insert into public.orders (
    user_id, customer_name, customer_phone, customer_email, delivery_address,
    delivery_city, delivery_postal_code, delivery_latitude, delivery_longitude,
    delivery_notes, payment_method
  ) values (
    v_uid, trim(p_customer_name), trim(p_customer_phone), v_profile.email, trim(p_delivery_address),
    p_delivery_city, p_delivery_postal_code, p_delivery_latitude, p_delivery_longitude,
    p_delivery_notes, p_payment_method
  ) returning id into v_order;

  for v_elem in select * from jsonb_array_elements(p_items) loop
    v_type := v_elem ->> 'type';
    v_ref  := (v_elem ->> 'id')::uuid;
    v_qty  := coalesce((v_elem ->> 'quantity')::integer, 1);
    if v_qty < 1 or v_qty > 50 then raise exception 'Invalid quantity'; end if;

    if v_type = 'article' then
      select * into v_art from public.articles where id = v_ref and is_available;
      if not found then raise exception 'An article in your order is no longer available'; end if;
      insert into public.order_items (order_id, item_type, article_id, item_name, unit_price, quantity)
      values (v_order, 'article', v_art.id, v_art.name, v_art.price, v_qty);

    elsif v_type = 'box' then
      select * into v_box from public.boxes where id = v_ref and is_available;
      if not found then raise exception 'A box in your order is no longer available'; end if;
      select jsonb_agg(jsonb_build_object('name', a.name, 'quantity', bi.quantity) order by a.name)
        into v_details
        from public.box_items bi join public.articles a on a.id = bi.article_id
       where bi.box_id = v_box.id;
      insert into public.order_items (order_id, item_type, box_id, item_name, details, unit_price, quantity)
      values (v_order, 'box', v_box.id, v_box.name, v_details, v_box.price, v_qty);

    elsif v_type = 'custom_box' then
      if v_qty <> 1 then raise exception 'A custom box is ordered one at a time'; end if;
      select * into v_cbox from public.custom_boxes
       where id = v_ref and user_id = v_uid and ordered_at is null for update;
      if not found then raise exception 'Custom box not found or already ordered'; end if;

      -- re-read current catalog prices / availability (trigger refreshes snapshots)
      update public.custom_box_items set quantity = quantity where custom_box_id = v_cbox.id;
      select * into v_cbox from public.custom_boxes where id = v_cbox.id;

      select coalesce(sum(quantity), 0) into v_count
        from public.custom_box_items where custom_box_id = v_cbox.id;
      if v_count < (select min_items from public.box_sizes where id = v_cbox.box_size_id) then
        raise exception 'Your custom box needs at least % items',
          (select min_items from public.box_sizes where id = v_cbox.box_size_id);
      end if;

      select jsonb_build_object(
               'size', v_cbox.box_size_name,
               'items', coalesce(jsonb_agg(jsonb_build_object(
                          'name', article_name, 'quantity', quantity, 'unit_price', unit_price)
                          order by article_name), '[]'::jsonb))
        into v_details
        from public.custom_box_items where custom_box_id = v_cbox.id;

      insert into public.order_items (order_id, item_type, custom_box_id, item_name, details, unit_price, quantity)
      values (v_order, 'custom_box', v_cbox.id,
              'Custom box - ' || v_cbox.box_size_name || coalesce(' (' || v_cbox.name || ')', ''),
              v_details, v_cbox.total_price, 1);

      update public.custom_boxes set ordered_at = now() where id = v_cbox.id;
    else
      raise exception 'Unknown item type: %', v_type;
    end if;
  end loop;

  select subtotal into v_subtotal from public.orders where id = v_order;
  if found and v_settings.min_order_amount > 0 and v_subtotal < v_settings.min_order_amount then
    raise exception 'Minimum order amount is %', v_settings.min_order_amount;
  end if;

  v_fee := coalesce(v_settings.delivery_fee, 0);
  if v_settings.free_delivery_threshold is not null and v_subtotal >= v_settings.free_delivery_threshold then
    v_fee := 0;
  end if;
  update public.orders set delivery_fee = v_fee where id = v_order;  -- trigger recomputes total

  return v_order;
end $$;

-- 6.3 A customer may cancel their own order while it is still pending
create or replace function public.cancel_my_order(p_order_id uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.orders
     set status = 'cancelled', cancel_reason = p_reason
   where id = p_order_id and user_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'Only your own pending orders can be cancelled';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 7. ANALYTICS
-- ---------------------------------------------------------------------
-- "orders_count" and "revenue" ignore cancelled orders.
-- Views use security_invoker, so RLS applies: admins see everything,
-- a customer would only see aggregates of their own orders.

create or replace view public.v_sales_daily with (security_invoker = true) as
select (o.created_at at time zone public.store_tz())::date                        as period_start,
       count(*) filter (where o.status <> 'cancelled')                            as orders_count,
       count(*) filter (where o.status =  'cancelled')                            as cancelled_count,
       coalesce(sum(o.total_amount) filter (where o.status <> 'cancelled'), 0)    as revenue,
       coalesce(sum(o.total_amount) filter (where o.status =  'delivered'), 0)    as delivered_revenue,
       coalesce(round(avg(o.total_amount) filter (where o.status <> 'cancelled'), 3), 0) as avg_order_value
  from public.orders o
 group by 1
 order by 1 desc;

create or replace view public.v_sales_weekly with (security_invoker = true) as
select date_trunc('week', o.created_at at time zone public.store_tz())::date      as period_start, -- Monday
       count(*) filter (where o.status <> 'cancelled')                            as orders_count,
       count(*) filter (where o.status =  'cancelled')                            as cancelled_count,
       coalesce(sum(o.total_amount) filter (where o.status <> 'cancelled'), 0)    as revenue,
       coalesce(sum(o.total_amount) filter (where o.status =  'delivered'), 0)    as delivered_revenue,
       coalesce(round(avg(o.total_amount) filter (where o.status <> 'cancelled'), 3), 0) as avg_order_value
  from public.orders o
 group by 1
 order by 1 desc;

create or replace view public.v_sales_monthly with (security_invoker = true) as
select date_trunc('month', o.created_at at time zone public.store_tz())::date     as period_start,
       count(*) filter (where o.status <> 'cancelled')                            as orders_count,
       count(*) filter (where o.status =  'cancelled')                            as cancelled_count,
       coalesce(sum(o.total_amount) filter (where o.status <> 'cancelled'), 0)    as revenue,
       coalesce(sum(o.total_amount) filter (where o.status =  'delivered'), 0)    as delivered_revenue,
       coalesce(round(avg(o.total_amount) filter (where o.status <> 'cancelled'), 3), 0) as avg_order_value
  from public.orders o
 group by 1
 order by 1 desc;

-- Best sellers (non-cancelled orders)
create or replace view public.v_top_sellers with (security_invoker = true) as
select oi.item_type,
       oi.item_name,
       sum(oi.quantity)   as units_sold,
       sum(oi.line_total) as revenue
  from public.order_items oi
  join public.orders o on o.id = oi.order_id and o.status <> 'cancelled'
 group by oi.item_type, oi.item_name
 order by units_sold desc;

-- Customer overview for the admin "Customers" screen
create or replace view public.v_customer_overview with (security_invoker = true) as
select p.id, p.full_name, p.email, p.phone, p.role, p.status, p.suspended_reason, p.created_at,
       coalesce(s.orders_count, 0) as orders_count,
       coalesce(s.total_spent, 0)  as total_spent,
       s.last_order_at
  from public.profiles p
  left join lateral (
    select count(*) filter (where o.status <> 'cancelled')                         as orders_count,
           sum(o.total_amount) filter (where o.status <> 'cancelled')              as total_spent,
           max(o.created_at)                                                       as last_order_at
      from public.orders o where o.user_id = p.id
  ) s on true;

-- One RPC for the dashboard charts: day | week | month, optional date range
-- select * from admin_sales_report('day',   current_date - 30);
-- select * from admin_sales_report('week',  current_date - 90);
-- select * from admin_sales_report('month');
create or replace function public.admin_sales_report(
  p_granularity text,
  p_from        date default null,
  p_to          date default null
) returns table (
  period_start    date,
  orders_count    bigint,
  cancelled_count bigint,
  revenue         numeric,
  avg_order_value numeric
) language plpgsql stable security definer set search_path = public as $$
declare v_tz text := public.store_tz();
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if p_granularity not in ('day', 'week', 'month') then
    raise exception 'p_granularity must be day, week or month';
  end if;

  return query
  select date_trunc(p_granularity, o.created_at at time zone v_tz)::date,
         count(*) filter (where o.status <> 'cancelled'),
         count(*) filter (where o.status =  'cancelled'),
         coalesce(sum(o.total_amount) filter (where o.status <> 'cancelled'), 0),
         coalesce(round(avg(o.total_amount) filter (where o.status <> 'cancelled'), 3), 0)
    from public.orders o
   where (p_from is null or (o.created_at at time zone v_tz)::date >= p_from)
     and (p_to   is null or (o.created_at at time zone v_tz)::date <= p_to)
   group by 1
   order by 1 desc;
end $$;

-- ---------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.customer_addresses    enable row level security;
alter table public.store_settings        enable row level security;
alter table public.working_hours         enable row level security;
alter table public.categories            enable row level security;
alter table public.articles              enable row level security;
alter table public.boxes                 enable row level security;
alter table public.box_items             enable row level security;
alter table public.box_sizes             enable row level security;
alter table public.box_size_categories   enable row level security;
alter table public.custom_boxes          enable row level security;
alter table public.custom_box_items      enable row level security;
alter table public.orders                enable row level security;
alter table public.order_items           enable row level security;
alter table public.order_status_history  enable row level security;

-- 8.1 Public storefront data: anyone reads, only admins write
do $$
declare t text;
begin
  foreach t in array array[
    'store_settings','working_hours','categories','articles',
    'boxes','box_items','box_sizes','box_size_categories'
  ] loop
    execute format(
      'create policy "public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format(
      'create policy "admin write" on public.%I for all to authenticated
         using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- 8.2 Profiles
create policy "own profile read"   on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "admin profiles all" on public.profiles for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- 8.3 Addresses
create policy "own addresses" on public.customer_addresses for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "admin addresses read" on public.customer_addresses for select to authenticated
  using ((select public.is_admin()));

-- 8.4 Custom boxes (drafts)
create policy "own custom boxes read" on public.custom_boxes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own custom boxes insert" on public.custom_boxes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_active_customer()));
create policy "own custom boxes update" on public.custom_boxes for update to authenticated
  using (user_id = (select auth.uid()) and ordered_at is null)
  with check (user_id = (select auth.uid()));
create policy "own custom boxes delete" on public.custom_boxes for delete to authenticated
  using (user_id = (select auth.uid()) and ordered_at is null);
create policy "admin custom boxes" on public.custom_boxes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "own custom box items read" on public.custom_box_items for select to authenticated
  using (exists (select 1 from public.custom_boxes cb
                  where cb.id = custom_box_id and cb.user_id = (select auth.uid())));
create policy "own custom box items write" on public.custom_box_items for all to authenticated
  using (exists (select 1 from public.custom_boxes cb
                  where cb.id = custom_box_id and cb.user_id = (select auth.uid())
                    and cb.ordered_at is null))
  with check (exists (select 1 from public.custom_boxes cb
                       where cb.id = custom_box_id and cb.user_id = (select auth.uid())
                         and cb.ordered_at is null)
              and (select public.is_active_customer()));
create policy "admin custom box items" on public.custom_box_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- 8.5 Orders: customers READ their own; they create orders only through create_order()
create policy "own orders read" on public.orders for select to authenticated
  using (user_id = (select auth.uid()));
create policy "admin orders all" on public.orders for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "own order items read" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o
                  where o.id = order_id and o.user_id = (select auth.uid())));
create policy "admin order items all" on public.order_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "own order history read" on public.order_status_history for select to authenticated
  using (exists (select 1 from public.orders o
                  where o.id = order_id and o.user_id = (select auth.uid())));
create policy "admin order history all" on public.order_status_history for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- 9. REALTIME + GRANTS
-- ---------------------------------------------------------------------
-- Live orders feed for the admin dashboard (RLS still applies to subscribers)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.orders;      exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.order_items; exception when duplicate_object then null; end;
  end if;
end $$;

revoke all on function public.create_order(jsonb, text, text, text, text, text, numeric, numeric, text, public.payment_method) from public, anon;
grant  execute on function public.create_order(jsonb, text, text, text, text, text, numeric, numeric, text, public.payment_method) to authenticated;

revoke all on function public.cancel_my_order(uuid, text) from public, anon;
grant  execute on function public.cancel_my_order(uuid, text) to authenticated;

revoke all on function public.admin_sales_report(text, date, date) from public, anon;
grant  execute on function public.admin_sales_report(text, date, date) to authenticated;

revoke all on public.v_sales_daily, public.v_sales_weekly, public.v_sales_monthly,
              public.v_top_sellers, public.v_customer_overview from anon;

-- ---------------------------------------------------------------------
-- 10. SEED DATA
-- ---------------------------------------------------------------------
insert into public.store_settings (
  id, shop_name, tagline, description, address_line, city, postal_code, country,
  latitude, longitude, phone, email, currency, timezone,
  delivery_fee, free_delivery_threshold, min_order_amount, accepting_orders
) values (
  1, 'Bean & Crumb', 'Freshly roasted, freshly baked',
  'Neighbourhood coffee shop: specialty coffee, fresh juices, cakes and gift boxes.',
  '12 Coffee Street', 'Your City', '1000', 'Your Country',
  36.800000, 10.180000, '+000 00 000 000', 'hello@beanandcrumb.example',
  'EUR', 'UTC',                      -- <-- set your currency and timezone
  3.000, 40.000, 10.000, true
);

insert into public.working_hours (day_of_week, open_time, close_time, is_closed) values
  (0, '09:00', '20:00', false),   -- Sunday
  (1, '08:00', '22:00', false),
  (2, '08:00', '22:00', false),
  (3, '08:00', '22:00', false),
  (4, '08:00', '22:00', false),
  (5, '08:00', '23:00', false),
  (6, '08:00', '23:00', false);

insert into public.categories (name, slug, description, sort_order) values
  ('Coffee',   'coffee',   'Hot and iced coffee drinks',   1),
  ('Juices',   'juices',   'Freshly squeezed juices',      2),
  ('Cakes',    'cakes',    'Homemade cakes and slices',    3),
  ('Pastries', 'pastries', 'Baked every morning',          4);

insert into public.articles (category_id, name, slug, description, price, sort_order)
select c.id, v.name, v.slug, v.description, v.price, v.sort_order
from (values
  ('coffee',   'Espresso',          'espresso',          'Single shot, rich and intense',           2.500, 1),
  ('coffee',   'Cappuccino',        'cappuccino',        'Espresso, steamed milk and foam',         3.500, 2),
  ('coffee',   'Caffe Latte',       'caffe-latte',       'Smooth espresso with plenty of milk',     3.800, 3),
  ('coffee',   'Iced Coffee',       'iced-coffee',       'Cold brew over ice',                      4.000, 4),
  ('juices',   'Orange Juice',      'orange-juice',      'Freshly squeezed oranges',                4.500, 1),
  ('juices',   'Strawberry Smoothie','strawberry-smoothie','Strawberries, banana and yoghurt',      5.000, 2),
  ('cakes',    'Chocolate Cake',    'chocolate-cake',    'Rich dark chocolate slice',               5.500, 1),
  ('cakes',    'Cheesecake',        'cheesecake',        'Creamy New York style slice',             5.800, 2),
  ('pastries', 'Butter Croissant',  'butter-croissant',  'Flaky and golden',                        2.200, 1),
  ('pastries', 'Pain au Chocolat',  'pain-au-chocolat',  'Croissant dough with dark chocolate',     2.600, 2),
  ('pastries', 'Almond Cookie',     'almond-cookie',     'Crunchy homemade cookie',                 1.800, 3)
) as v(cat_slug, name, slug, description, price, sort_order)
join public.categories c on c.slug = v.cat_slug;

insert into public.boxes (name, slug, description, price, sort_order) values
  ('Breakfast Box',    'breakfast-box',    '2 croissants, 1 orange juice and 1 cappuccino', 11.000, 1),
  ('Coffee Lover Box', 'coffee-lover-box', 'Cappuccino, latte, espresso and 2 cookies',     12.500, 2),
  ('Sweet Gift Box',   'sweet-gift-box',   'Chocolate cake, cheesecake and 2 pastries',     15.000, 3);

insert into public.box_items (box_id, article_id, quantity)
select b.id, a.id, v.qty
from (values
  ('breakfast-box',    'butter-croissant', 2),
  ('breakfast-box',    'orange-juice',     1),
  ('breakfast-box',    'cappuccino',       1),
  ('coffee-lover-box', 'cappuccino',       1),
  ('coffee-lover-box', 'caffe-latte',      1),
  ('coffee-lover-box', 'espresso',         1),
  ('coffee-lover-box', 'almond-cookie',    2),
  ('sweet-gift-box',   'chocolate-cake',   1),
  ('sweet-gift-box',   'cheesecake',       1),
  ('sweet-gift-box',   'pain-au-chocolat', 2)
) as v(box_slug, art_slug, qty)
join public.boxes    b on b.slug = v.box_slug
join public.articles a on a.slug = v.art_slug;

insert into public.box_sizes (name, description, base_price, min_items, max_items, sort_order) values
  ('Small',  'Up to 4 items',  1.500, 2,  4, 1),
  ('Medium', 'Up to 6 items',  2.500, 3,  6, 2),
  ('Large',  'Up to 10 items', 3.500, 5, 10, 3);

-- Example rule (optional): Small boxes can only contain pastries and cakes.
-- insert into public.box_size_categories (box_size_id, category_id)
-- select s.id, c.id from public.box_sizes s, public.categories c
--  where s.name = 'Small' and c.slug in ('pastries','cakes');

-- ---------------------------------------------------------------------
-- AFTER SEEDING: create your admin
-- 1) Sign up normally through your site or Supabase Auth > Users.
-- 2) Then run (as postgres in the SQL editor):
--      update public.profiles set role = 'admin' where email = 'you@example.com';
--
-- QUICK TEST of the ordering flow in the SQL editor (replace the UUID with a
-- real auth user id):
--   select set_config('request.jwt.claim.sub', '<user-uuid>', true);
--   select public.create_order(
--     jsonb_build_array(
--       jsonb_build_object('type','article','id',(select id from articles where slug='espresso'),'quantity',3),
--       jsonb_build_object('type','box','id',(select id from boxes where slug='breakfast-box'),'quantity',1)),
--     'Test Customer', '+000 11 111 111', '5 Test Street', 'Your City', '1000', null, null, 'Ring twice');
--   select order_number, status, subtotal, delivery_fee, total_amount from orders;
--   select * from v_sales_daily;
-- ---------------------------------------------------------------------
