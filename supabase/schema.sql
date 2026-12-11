-- LG STAR · 社区作者档案
-- 在 Supabase Dashboard → SQL Editor 整段执行；可重复执行。
-- 新投稿默认 pending，需在 Table Editor 把 status 改成 approved 才会公开。

create sequence if not exists public.lg_profile_seq start with 1;

create table if not exists public.lg_profiles (
  id          text primary key default ('COM' || lpad(nextval('public.lg_profile_seq')::text, 4, '0')),
  created_at  timestamptz not null default now(),
  status      text not null default 'pending',
  name        text not null,
  data        jsonb not null,
  constraint lg_profiles_status_chk check (status in ('pending', 'approved', 'rejected')),
  constraint lg_profiles_name_len   check (char_length(name) between 1 and 40),
  constraint lg_profiles_data_obj   check (jsonb_typeof(data) = 'object'),
  constraint lg_profiles_data_size  check (length(data::text) <= 30000)
);

create index if not exists lg_profiles_status_created_idx
  on public.lg_profiles (status, created_at desc);

alter table public.lg_profiles enable row level security;

drop policy if exists "lg profiles public read approved" on public.lg_profiles;
create policy "lg profiles public read approved"
  on public.lg_profiles for select
  using (status = 'approved');

drop policy if exists "lg profiles anon insert pending" on public.lg_profiles;
create policy "lg profiles anon insert pending"
  on public.lg_profiles for insert
  to anon, authenticated
  with check (status = 'pending');

grant usage on schema public to anon, authenticated;
grant select on public.lg_profiles to anon, authenticated;
grant insert on public.lg_profiles to anon, authenticated;
grant usage, select on sequence public.lg_profile_seq to anon, authenticated;

-- 图片桶：公开读取；匿名只能新增，不能改/删；单文件 3MB，仅图片。
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('author-media', 'author-media', true, 3145728,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "lg author media public read" on storage.objects;
create policy "lg author media public read"
  on storage.objects for select
  using (bucket_id = 'author-media');

drop policy if exists "lg author media anon upload" on storage.objects;
create policy "lg author media anon upload"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'author-media');

-- 自检
select 'lg_profiles' as table_name, count(*) as rows from public.lg_profiles
union all
select 'bucket', count(*) from storage.buckets where id = 'author-media';
