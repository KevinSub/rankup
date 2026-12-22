-- Run this in your Supabase Dashboard -> SQL Editor
-- Uses pgcrypto (bcrypt) + secure RPC functions so username/password signup
-- and auto-sync work instantly with NO email rate limits.

create extension if not exists pgcrypto;

create table if not exists public.user_saves (
  username text primary key,
  password_hash text not null,
  save_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Lock down direct table access; all reads/writes go through the RPCs below
alter table public.user_saves enable row level security;

create or replace function public.rankup_signup(
  p_username text,
  p_password text,
  p_save_data jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := lower(trim(p_username));
  v_now timestamptz := now();
begin
  if v_user !~ '^[a-z0-9_$-]{3,24}$' then
    raise exception 'Username must be 3-24 characters (letters, numbers, _, -, or $).';
  end if;
  if length(p_password) < 6 then
    raise exception 'Password must be at least 6 characters.';
  end if;
  if exists (select 1 from public.user_saves where username = v_user) then
    raise exception 'That username is already taken.';
  end if;

  insert into public.user_saves (username, password_hash, save_data, updated_at)
  values (v_user, crypt(p_password, gen_salt('bf')), coalesce(p_save_data, '{}'::jsonb), v_now);

  return jsonb_build_object('username', v_user, 'save_data', coalesce(p_save_data, '{}'::jsonb), 'updated_at', v_now);
end;
$$;

create or replace function public.rankup_login(
  p_username text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := lower(trim(p_username));
  v_row public.user_saves%rowtype;
begin
  select * into v_row from public.user_saves where username = v_user;
  if not found or v_row.password_hash <> crypt(p_password, v_row.password_hash) then
    raise exception 'Invalid username or password.';
  end if;

  return jsonb_build_object('username', v_row.username, 'save_data', v_row.save_data, 'updated_at', v_row.updated_at);
end;
$$;

create or replace function public.rankup_save(
  p_username text,
  p_password text,
  p_save_data jsonb
)
returns timestamptz
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := lower(trim(p_username));
  v_now timestamptz := now();
begin
  update public.user_saves
  set save_data = coalesce(p_save_data, '{}'::jsonb),
      updated_at = v_now
  where username = v_user
    and password_hash = crypt(p_password, password_hash);

  if not found then
    raise exception 'Invalid username or password.';
  end if;

  return v_now;
end;
$$;

create or replace function public.rankup_change_password(
  p_username text,
  p_old_password text,
  p_new_password text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := lower(trim(p_username));
begin
  if length(p_new_password) < 6 then
    raise exception 'New password must be at least 6 characters.';
  end if;

  update public.user_saves
  set password_hash = crypt(p_new_password, gen_salt('bf')),
      updated_at = now()
  where username = v_user
    and password_hash = crypt(p_old_password, password_hash);

  if not found then
    raise exception 'Current password is incorrect.';
  end if;

  return true;
end;
$$;

grant execute on function public.rankup_signup(text, text, jsonb) to anon, authenticated;
grant execute on function public.rankup_login(text, text) to anon, authenticated;
grant execute on function public.rankup_save(text, text, jsonb) to anon, authenticated;
grant execute on function public.rankup_change_password(text, text, text) to anon, authenticated;

-- Push subscriptions for background Web Push reminders
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  username text not null references public.user_saves(username) on delete cascade,
  subscription jsonb not null,
  last_start_sent text,
  last_end_sent text,
  updated_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create or replace function public.rankup_save_push_sub(
  p_username text,
  p_password text,
  p_subscription jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := lower(trim(p_username));
  v_endpoint text := p_subscription->>'endpoint';
begin
  if v_endpoint is null or v_endpoint = '' then
    raise exception 'Invalid push subscription.';
  end if;

  if not exists (
    select 1 from public.user_saves
    where username = v_user and password_hash = crypt(p_password, password_hash)
  ) then
    raise exception 'Invalid username or password.';
  end if;

  insert into public.push_subscriptions (endpoint, username, subscription, updated_at)
  values (v_endpoint, v_user, p_subscription, now())
  on conflict (endpoint) do update
    set username = excluded.username,
        subscription = excluded.subscription,
        updated_at = now();

  return true;
end;
$$;

grant execute on function public.rankup_save_push_sub(text, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
