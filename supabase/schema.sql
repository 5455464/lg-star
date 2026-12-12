-- LG STAR · 社区作者档案
-- 在 Supabase Dashboard → SQL Editor 整段执行；可重复执行。
-- 新投稿默认 pending，需在 Table Editor 把 status 改成 approved 才会公开。

create sequence if not exists public.lg_profile_seq start with 1;

create table if not exists public.lg_profiles (
  id          text primary key default ('COM' || lpad(nextval('public.lg_profile_seq')::text, 4, '0')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz,
  status      text not null default 'pending',
  name        text not null,
  data        jsonb not null,
  constraint lg_profiles_status_chk check (status in ('pending', 'approved', 'rejected')),
  constraint lg_profiles_name_len   check (char_length(name) between 1 and 40),
  constraint lg_profiles_data_obj   check (jsonb_typeof(data) = 'object'),
  constraint lg_profiles_data_size  check (length(data::text) <= 30000)
);

alter table public.lg_profiles add column if not exists reviewed_at timestamptz;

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

-- ============================================================
-- 管理后台：密码哈希 + 审核函数（admin.html 使用）
-- 首次打开 admin.html 设置管理员密码；密码只以 bcrypt 哈希保存。
-- ============================================================
create extension if not exists pgcrypto;

create table if not exists public.lg_admin_config (
  id            smallint primary key default 1 check (id = 1),
  password_hash text not null,
  created_at    timestamptz not null default now()
);

alter table public.lg_admin_config enable row level security;

create or replace function public.lg_admin_ok(p_password text)
returns boolean
language sql
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1
      from public.lg_admin_config
     where id = 1
       and password_hash = crypt(coalesce(p_password, ''), password_hash)
  );
$$;

create or replace function public.lg_admin_state()
returns jsonb
language sql
security definer
set search_path = public, extensions, pg_temp
as $$
  select jsonb_build_object(
    'configured', exists (select 1 from public.lg_admin_config)
  );
$$;

create or replace function public.lg_admin_setup(p_password text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if length(coalesce(p_password, '')) < 10 then
    raise exception 'password must be at least 10 characters' using errcode = '22023';
  end if;
  if exists (select 1 from public.lg_admin_config) then
    raise exception 'admin already configured' using errcode = '42501';
  end if;
  insert into public.lg_admin_config (id, password_hash)
  values (1, crypt(p_password, gen_salt('bf', 10)));
  return true;
end;
$$;

create or replace function public.lg_admin_login(p_password text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  ok boolean;
begin
  ok := public.lg_admin_ok(p_password);
  if not ok then
    perform pg_sleep(0.35);
  end if;
  return ok;
end;
$$;

create or replace function public.lg_admin_list(p_password text, p_status text default null)
returns setof public.lg_profiles
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not public.lg_admin_ok(p_password) then
    perform pg_sleep(0.35);
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if p_status is not null and p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'bad status' using errcode = '22023';
  end if;
  return query
    select *
      from public.lg_profiles
     where p_status is null or status = p_status
     order by created_at desc;
end;
$$;

create or replace function public.lg_admin_review(p_password text, p_id text, p_status text)
returns public.lg_profiles
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_row public.lg_profiles;
begin
  if not public.lg_admin_ok(p_password) then
    perform pg_sleep(0.35);
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'bad status' using errcode = '22023';
  end if;
  update public.lg_profiles
     set status = p_status,
         reviewed_at = case when p_status = 'pending' then null else now() end
   where id = p_id
   returning * into v_row;
  if v_row.id is null then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  return v_row;
end;
$$;

create or replace function public.lg_admin_stats(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v jsonb;
begin
  if not public.lg_admin_ok(p_password) then
    perform pg_sleep(0.35);
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select jsonb_build_object(
    'pending',  count(*) filter (where status = 'pending'),
    'approved', count(*) filter (where status = 'approved'),
    'rejected', count(*) filter (where status = 'rejected')
  ) into v
  from public.lg_profiles;
  return v;
end;
$$;

revoke all on function public.lg_admin_ok(text) from public, anon, authenticated;
revoke all on function public.lg_admin_state() from public, anon, authenticated;
revoke all on function public.lg_admin_setup(text) from public, anon, authenticated;
revoke all on function public.lg_admin_login(text) from public, anon, authenticated;
revoke all on function public.lg_admin_list(text, text) from public, anon, authenticated;
revoke all on function public.lg_admin_review(text, text, text) from public, anon, authenticated;
revoke all on function public.lg_admin_stats(text) from public, anon, authenticated;

grant execute on function public.lg_admin_state() to anon, authenticated;
grant execute on function public.lg_admin_setup(text) to anon, authenticated;
grant execute on function public.lg_admin_login(text) to anon, authenticated;
grant execute on function public.lg_admin_list(text, text) to anon, authenticated;
grant execute on function public.lg_admin_review(text, text, text) to anon, authenticated;
grant execute on function public.lg_admin_stats(text) to anon, authenticated;

select 'admin functions' as installed, count(*) as n
from pg_proc
where proname in ('lg_admin_state','lg_admin_setup','lg_admin_login','lg_admin_list','lg_admin_review','lg_admin_stats');

-- 管理员编辑档案内容/配色（只改 data，不改 id/status）
create or replace function public.lg_admin_update(p_password text, p_id text, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not public.lg_admin_ok(p_password) then
    raise exception 'unauthorized';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'invalid data';
  end if;
  update public.lg_profiles set data = p_data where id = p_id;
  if not found then
    raise exception 'not found';
  end if;
  return jsonb_build_object('ok', true, 'id', p_id);
end;
$$;
grant execute on function public.lg_admin_update(text, text, jsonb) to anon;
