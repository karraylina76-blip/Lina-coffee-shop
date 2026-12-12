-- =====================================================================
--  LINA coffee shop, update v5: editable sections, category order,
--  archiving of old orders. Run ONCE in the Supabase SQL Editor,
--  after 05_migration_v4.sql.
-- =====================================================================

-- 1. Editable texts of the site sections (also the names in the top menu)
create table if not exists public.page_sections (
  key text primary key check (key ~ '^[a-z_]{2,20}$'),
  nav_label text check (char_length(nav_label) <= 30),
  title     text check (char_length(title)     <= 80),
  body      text check (char_length(body)      <= 600),
  updated_at timestamptz not null default now()
);
alter table public.page_sections enable row level security;
drop policy if exists "public read" on public.page_sections;
drop policy if exists "admin write" on public.page_sections;
create policy "public read" on public.page_sections for select to anon, authenticated using (true);
create policy "admin write" on public.page_sections for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop trigger if exists trg_page_sections_updated_at on public.page_sections;
create trigger trg_page_sections_updated_at before update on public.page_sections
  for each row execute function public.set_updated_at();
insert into public.page_sections (key, nav_label, title, body) values
  ('menu',  'Menu', 'Menu', null),
  ('boxes', 'Coffrets', 'Coffrets', 'À offrir, ou à partager à table.'),
  ('build', 'Composer mon coffret', null, null),
  ('visit', 'Nous rendre visite', 'Nous rendre visite', null),
  ('find',  null, 'Nous trouver', null)
on conflict (key) do nothing;

-- 2. Reorder categories (one atomic call, admins only)
create or replace function public.admin_reorder_categories(p_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update public.categories c set sort_order = (o.pos * 10)::integer
    from unnest(p_ids) with ordinality as o(id, pos) where c.id = o.id;
end $$;
revoke all on function public.admin_reorder_categories(uuid[]) from public, anon;
grant execute on function public.admin_reorder_categories(uuid[]) to authenticated;

-- 3. Archive of old orders (kept for the statistics, hidden from customers)
create table if not exists public.orders_archive (
  like public.orders,
  items jsonb,
  archived_at timestamptz not null default now(),
  primary key (id)
);
alter table public.orders_archive enable row level security;
drop policy if exists "admin read" on public.orders_archive;
create policy "admin read" on public.orders_archive for select to authenticated using ((select public.is_admin()));
revoke all on public.orders_archive from anon;
grant select on public.orders_archive to authenticated;

create or replace function public.archive_old_orders_internal(p_months integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v_ids uuid[]; v_boxes uuid[]; n integer;
begin
  select array_agg(id) into v_ids from public.orders
   where status in ('delivered', 'cancelled') and created_at < now() - make_interval(months => p_months);
  if v_ids is null then return 0; end if;
  select array_agg(distinct custom_box_id) into v_boxes from public.order_items
   where order_id = any(v_ids) and custom_box_id is not null;
  insert into public.orders_archive
    select o.*, (select coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) from public.order_items i where i.order_id = o.id), now()
      from public.orders o where o.id = any(v_ids)
  on conflict (id) do nothing;
  delete from public.orders where id = any(v_ids);
  get diagnostics n = row_count;
  if v_boxes is not null then delete from public.custom_boxes where id = any(v_boxes); end if;
  return n;
end $$;
revoke all on function public.archive_old_orders_internal(integer) from public, anon, authenticated;

create or replace function public.admin_archive_old_orders(p_months integer default 2)
returns integer language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_months < 1 then raise exception 'p_months must be at least 1'; end if;
  return public.archive_old_orders_internal(p_months);
end $$;
revoke all on function public.admin_archive_old_orders(integer) from public, anon;
grant execute on function public.admin_archive_old_orders(integer) to authenticated;

-- 4. Statistics keep counting archived orders
create or replace function public.admin_sales_report(p_granularity text, p_from date default null, p_to date default null)
returns table (period_start date, orders_count bigint, cancelled_count bigint, revenue numeric, avg_order_value numeric)
language plpgsql stable security definer set search_path = public as $$
declare v_tz text := public.store_tz();
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_granularity not in ('day', 'week', 'month') then raise exception 'p_granularity must be day, week or month'; end if;
  return query
  select date_trunc(p_granularity, o.created_at at time zone v_tz)::date,
         count(*) filter (where o.status <> 'cancelled'),
         count(*) filter (where o.status =  'cancelled'),
         coalesce(sum(o.total_amount) filter (where o.status <> 'cancelled'), 0),
         coalesce(round(avg(o.total_amount) filter (where o.status <> 'cancelled'), 3), 0)
    from (select created_at, status, total_amount from public.orders
          union all
          select created_at, status, total_amount from public.orders_archive) o
   where (p_from is null or (o.created_at at time zone v_tz)::date >= p_from)
     and (p_to   is null or (o.created_at at time zone v_tz)::date <= p_to)
   group by 1 order by 1 desc;
end $$;

-- 5. Scheduled jobs (needs the pg_cron extension; if it is missing you get a notice, not an error)
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname in ('archive-old-orders', 'keep-alive');
  perform cron.schedule('archive-old-orders', '0 3 1 */2 *', 'select public.archive_old_orders_internal(2)');
  perform cron.schedule('keep-alive', '0 6 * * *', 'select 1');
exception when others then
  raise notice 'pg_cron is not available (%). Enable it in Database > Extensions, then run this block again.', sqlerrm;
end $$;
