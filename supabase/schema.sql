-- LG STAR · 社区作者档案
-- 在 Supabase Dashboard → SQL Editor 整段执行；可重复执行。
-- 新投稿默认 pending，需在 Table Editor 把 status 改成 approved 才会公开。

create sequence if not exists public.lg_profile_seq start with 13;

create table if not exists public.lg_profiles (
  id          text primary key default ('STAR' || lpad(nextval('public.lg_profile_seq')::text, 4, '0')),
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

-- ============================================================
-- 用户名 + 密码登录（不依赖邮箱/短信，管理员无需逐个发码）
-- ============================================================
create extension if not exists pgcrypto;

alter table public.lg_profiles add column if not exists user_id uuid;
create index if not exists lg_profiles_user_id_idx on public.lg_profiles(user_id);

create table if not exists public.lg_users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  username_norm text not null unique,
  password_hash text not null,
  status text not null default 'active' check (status in ('active','disabled')),
  failed_count int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
alter table public.lg_users enable row level security;
revoke all on public.lg_users from anon, authenticated;

create table if not exists public.lg_sessions (
  token_hash text primary key,
  user_id uuid not null references public.lg_users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.lg_sessions enable row level security;
revoke all on public.lg_sessions from anon, authenticated;

create or replace function public.lg_session_user(p_token text)
returns uuid language sql security definer set search_path = public, extensions, pg_temp as $$
  select s.user_id from public.lg_sessions s
  where s.token_hash = encode(digest(p_token, 'sha256'), 'hex') and s.expires_at > now()
  limit 1;
$$;

create or replace function public.lg_create_session(p_user uuid)
returns text language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_token text;
begin
  v_token := encode(gen_random_bytes(32), 'hex');
  delete from public.lg_sessions where expires_at < now();
  insert into public.lg_sessions(token_hash, user_id, expires_at)
  values (encode(digest(v_token, 'sha256'), 'hex'), p_user, now() + interval '30 days');
  return v_token;
end;
$$;

create or replace function public.lg_register(p_username text, p_password text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare u public.lg_users; v_name text; v_token text;
begin
  v_name := btrim(coalesce(p_username, ''));
  if v_name !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'username_invalid';
  end if;
  if length(coalesce(p_password, '')) < 8 then
    raise exception 'password_short';
  end if;
  if exists (select 1 from public.lg_users where username_norm = lower(v_name)) then
    raise exception 'username_taken';
  end if;
  insert into public.lg_users(username, username_norm, password_hash)
  values (v_name, lower(v_name), crypt(p_password, gen_salt('bf', 10)))
  returning * into u;
  v_token := public.lg_create_session(u.id);
  return jsonb_build_object('ok', true, 'token', v_token, 'username', u.username, 'expiresIn', 2592000);
end;
$$;

create or replace function public.lg_login(p_username text, p_password text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare u public.lg_users; v_token text;
begin
  select * into u from public.lg_users where username_norm = lower(btrim(coalesce(p_username, ''))) limit 1;
  if u.id is null then raise exception 'invalid_credentials'; end if;
  if u.status <> 'active' then raise exception 'account_disabled'; end if;
  if u.locked_until is not null and u.locked_until > now() then raise exception 'account_locked'; end if;
  if u.password_hash <> crypt(coalesce(p_password, ''), u.password_hash) then
    update public.lg_users
      set failed_count = failed_count + 1,
          locked_until = case when failed_count + 1 >= 5 then now() + interval '10 minutes' else locked_until end
      where id = u.id;
    raise exception 'invalid_credentials';
  end if;
  update public.lg_users set failed_count = 0, locked_until = null where id = u.id;
  v_token := public.lg_create_session(u.id);
  return jsonb_build_object('ok', true, 'token', v_token, 'username', u.username, 'expiresIn', 2592000);
end;
$$;

create or replace function public.lg_logout(p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  delete from public.lg_sessions where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.lg_me(p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_uid uuid;
begin
  v_uid := public.lg_session_user(p_token);
  if v_uid is null then return jsonb_build_object('ok', false); end if;
  return (select jsonb_build_object('ok', true, 'id', id, 'username', username)
          from public.lg_users where id = v_uid);
end;
$$;

create or replace function public.lg_my_profile(p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_uid uuid;
begin
  v_uid := public.lg_session_user(p_token);
  if v_uid is null then raise exception 'unauthorized'; end if;
  return (select to_jsonb(p) from public.lg_profiles p where p.user_id = v_uid order by p.created_at desc limit 1);
end;
$$;

create or replace function public.lg_submit_profile(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_uid uuid; v_id text; v_name text;
begin
  v_uid := public.lg_session_user(p_token);
  if v_uid is null then raise exception 'unauthorized'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'invalid_data'; end if;
  v_name := btrim(coalesce(p_data->>'name', ''));
  if length(v_name) < 1 or length(v_name) > 40 then raise exception 'invalid_name'; end if;
  -- LG 版本只收录 LG 社团，忽略前端传来的其他社团值。
  p_data := jsonb_set(p_data, '{society}', to_jsonb('LG社团'::text), true);
  insert into public.lg_profiles(user_id, name, data, status)
  values (v_uid, v_name, p_data, 'pending')
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'status', 'pending');
end;
$$;

create or replace function public.lg_admin_reset_password(p_password text, p_username text, p_new_password text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_name text;
begin
  if not public.lg_admin_ok(p_password) then raise exception 'unauthorized'; end if;
  if length(coalesce(p_new_password, '')) < 8 then raise exception 'password_short'; end if;
  v_name := btrim(coalesce(p_username, ''));
  update public.lg_users set password_hash = crypt(p_new_password, gen_salt('bf', 10)), failed_count = 0, locked_until = null
  where username_norm = lower(v_name);
  if not found then raise exception 'user_not_found'; end if;
  delete from public.lg_sessions s using public.lg_users u where s.user_id = u.id and u.username_norm = lower(v_name);
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.lg_register(text, text) to anon;
grant execute on function public.lg_login(text, text) to anon;
grant execute on function public.lg_logout(text) to anon;
grant execute on function public.lg_me(text) to anon;
grant execute on function public.lg_my_profile(text) to anon;
grant execute on function public.lg_submit_profile(text, jsonb) to anon;
grant execute on function public.lg_admin_reset_password(text, text, text) to anon;

create or replace function public.lg_change_password(p_token text, p_old text, p_new text)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_uid uuid;
begin
  v_uid := public.lg_session_user(p_token);
  if v_uid is null then raise exception 'unauthorized'; end if;
  if length(coalesce(p_new, '')) < 8 then raise exception 'password_short'; end if;
  if not exists (select 1 from public.lg_users where id = v_uid and password_hash = crypt(coalesce(p_old, ''), password_hash)) then
    raise exception 'invalid_password';
  end if;
  update public.lg_users set password_hash = crypt(p_new, gen_salt('bf', 10)) where id = v_uid;
  delete from public.lg_sessions where user_id = v_uid and token_hash <> encode(digest(p_token, 'sha256'), 'hex');
  return jsonb_build_object('ok', true);
end;
$$;
grant execute on function public.lg_change_password(text, text, text) to anon;
