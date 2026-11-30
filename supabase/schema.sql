-- PaperPress PDF — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Run this script in your Supabase Project SQL Editor (https://udhqzylgjiirjnbpgxir.supabase.co)

-- 1. Profiles table linked to auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Profiles RLS Policies: users can only read, insert, update, delete their own profile
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles
  for delete
  to authenticated
  using (auth.uid() = id);

-- 2. Conversion History table (stores metadata only; never stores user files)
create table if not exists public.conversion_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tool_name text not null,
  original_filename text not null,
  output_filename text not null,
  file_size bigint not null default 0,
  status text not null check (status in ('completed', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists conversion_history_user_id_created_at_idx
  on public.conversion_history (user_id, created_at desc);

alter table public.conversion_history enable row level security;

-- Conversion History RLS Policies: strict per-user isolation
drop policy if exists "Users can read own conversion history" on public.conversion_history;
create policy "Users can read own conversion history"
  on public.conversion_history
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own conversion history" on public.conversion_history;
create policy "Users can insert own conversion history"
  on public.conversion_history
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own conversion history" on public.conversion_history;
create policy "Users can update own conversion history"
  on public.conversion_history
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own conversion history" on public.conversion_history;
create policy "Users can delete own conversion history"
  on public.conversion_history
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. Automatic Profile Creation Trigger on Auth Signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
