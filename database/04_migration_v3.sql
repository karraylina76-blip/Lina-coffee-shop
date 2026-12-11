-- =====================================================================
--  LINA coffee shop, update v3: dashboard (photos, colors, logo).
--  Run ONCE in the Supabase SQL Editor, after migration_v2.sql.
-- =====================================================================

-- 1. Logo + safe photo links on the catalog
alter table public.store_settings add column if not exists logo_url text;
alter table public.store_settings drop constraint if exists store_logo_url_ok;
alter table public.store_settings add constraint store_logo_url_ok check (logo_url is null or logo_url ~ '^https://[^"\s)]+$') not valid;
alter table public.articles drop constraint if exists articles_image_url_ok;
alter table public.articles add constraint articles_image_url_ok check (image_url is null or image_url ~ '^https://[^"\s)]+$') not valid;
alter table public.boxes drop constraint if exists boxes_image_url_ok;
alter table public.boxes add constraint boxes_image_url_ok check (image_url is null or image_url ~ '^https://[^"\s)]+$') not valid;

-- 2. Site theme (one row): colors, banner, background
create table if not exists public.site_theme (
  id smallint primary key default 1 check (id = 1),
  color_primary   text check (color_primary   ~ '^#[0-9a-fA-F]{6}$'),
  color_secondary text check (color_secondary ~ '^#[0-9a-fA-F]{6}$'),
  color_text      text check (color_text      ~ '^#[0-9a-fA-F]{6}$'),
  color_button    text check (color_button    ~ '^#[0-9a-fA-F]{6}$'),
  color_surface   text check (color_surface   ~ '^#[0-9a-fA-F]{6}$'),
  background_image_url text check (background_image_url is null or background_image_url ~ '^https://[^"\s)]+$'),
  banner_image_url     text check (banner_image_url     is null or banner_image_url     ~ '^https://[^"\s)]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.site_theme (id) values (1) on conflict do nothing;
alter table public.site_theme enable row level security;
drop policy if exists "public read" on public.site_theme;
drop policy if exists "admin write" on public.site_theme;
create policy "public read" on public.site_theme for select to anon, authenticated using (true);
create policy "admin write" on public.site_theme for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select on public.site_theme to anon;
grant select, insert, update on public.site_theme to authenticated;
drop trigger if exists trg_site_theme_updated_at on public.site_theme;
create trigger trg_site_theme_updated_at before update on public.site_theme
  for each row execute function public.set_updated_at();

-- 3. Photo storage: everyone can SEE photos, only admins can upload, replace or delete
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "site-media admin insert" on storage.objects;
drop policy if exists "site-media admin update" on storage.objects;
drop policy if exists "site-media admin delete" on storage.objects;
create policy "site-media admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and (select public.is_admin()));
create policy "site-media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'site-media' and (select public.is_admin()))
  with check (bucket_id = 'site-media' and (select public.is_admin()));
create policy "site-media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and (select public.is_admin()));
