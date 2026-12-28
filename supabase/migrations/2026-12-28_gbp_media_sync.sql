-- ============================================================================
-- GBP media sync — photos and videos from Google Business Profile
--
-- /api/sync-gbp-media reads the showroom's Google Business Profile media list,
-- classifies each new photo or video with Gemini, copies the file into the
-- public `product-images` Storage bucket under /{category}/photos or
-- /{category}/videos, and inserts one row here.
--
-- Access:
--   * public read (the gallery page renders the rows for every visitor),
--   * admin-only writes from the admin panel,
--   * the scheduled sync writes with the service-role key (bypasses RLS).
--
-- Additive and idempotent: safe to run against an existing database, safe to
-- run twice.
-- ============================================================================

create table if not exists public.gbp_media (
  id              uuid primary key default gen_random_uuid(),
  -- Full Google resource name, e.g. accounts/.../locations/.../media/...
  gbp_name        text not null unique,
  gbp_create_time timestamptz not null,
  media_format    text not null check (media_format in ('PHOTO', 'VIDEO')),
  category        text not null check (
                    category in (
                      'Rings', 'Necklaces', 'Earrings', 'Bangles',
                      'Bracelets', 'Mangalsutras', 'Other'
                    )
                  ),
  title           text not null,
  -- Permanent public Storage URLs. Google URLs are never stored for playback.
  permanent_url   text not null,
  thumbnail_url   text,
  storage_path    text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.gbp_media is
  'Photos and videos synced from Google Business Profile, grouped by jewellery category.';

drop trigger if exists set_updated_at on public.gbp_media;
create trigger set_updated_at before update on public.gbp_media
  for each row execute function public.set_updated_at();

create index if not exists gbp_media_create_time_idx
  on public.gbp_media (gbp_create_time desc);
create index if not exists gbp_media_category_idx
  on public.gbp_media (category, gbp_create_time desc);

alter table public.gbp_media enable row level security;

drop policy if exists "gbp_media public select" on public.gbp_media;
create policy "gbp_media public select"
  on public.gbp_media for select
  to anon, authenticated
  using (true);

drop policy if exists "gbp_media admin all" on public.gbp_media;
create policy "gbp_media admin all"
  on public.gbp_media for all
  to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.gbp_media to anon, authenticated;
grant insert, update, delete on public.gbp_media to authenticated;
grant all on public.gbp_media to service_role;

-- The media files live in the existing public bucket (created by schema.sql).
-- Ensure it exists and that public read / admin write still hold.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "product-images public read" on storage.objects;
create policy "product-images public read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "product-images admin insert" on storage.objects;
create policy "product-images admin insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product-images admin update" on storage.objects;
create policy "product-images admin update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product-images admin delete" on storage.objects;
create policy "product-images admin delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Verify (run after applying):
--   1. select count(*) from public.gbp_media;             -- table exists
--   2. select policyname, cmd from pg_policies
--       where tablename = 'gbp_media';                    -- select + admin all
--   3. Run GET /api/sync-gbp-media with the cron secret and open /gallery.
-- ---------------------------------------------------------------------------
