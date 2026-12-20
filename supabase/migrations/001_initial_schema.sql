-- MyCircle Initial Schema (Supabase + Stream Chat architecture)
-- Supabase manages auth, profiles, interests, AI profiles, groups, and membership.
-- Stream Chat manages channels, real-time messages, typing indicators, presence, and read receipts.

create schema if not exists private;

-- 1. Profiles table linked 1:1 with auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  username text unique check (username is null or char_length(username) between 2 and 40),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 400),
  interests text[] not null default '{}'::text[],
  ai_profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_interests_gin on public.profiles using gin (interests);

-- 2. Groups table (circles)
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 500),
  category text not null default 'General' check (char_length(category) between 1 and 40),
  interests text[] not null default '{}'::text[],
  is_private boolean not null default false,
  max_members integer not null default 25 check (max_members between 2 and 500),
  created_by uuid not null references public.profiles (id) on delete cascade,
  stream_channel_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_groups_created_by on public.groups (created_by);
create index if not exists idx_groups_interests_gin on public.groups using gin (interests);
create index if not exists idx_groups_created_at_desc on public.groups (created_at desc);

-- 3. Group memberships table
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'moderator', 'member')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create index if not exists idx_group_members_user_id on public.group_members (user_id);
create index if not exists idx_group_members_group_id on public.group_members (group_id);

-- 4. Helper functions in non-exposed `private` schema
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists trg_groups_updated_at on public.groups;
create trigger trg_groups_updated_at
  before update on public.groups
  for each row execute function private.set_updated_at();

-- Avoid RLS recursion on group_members by checking membership in non-exposed private schema,
-- pinned strictly to (select auth.uid()).
create or replace function private.is_group_member(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = (select auth.uid())
  );
$$;

-- Auto-create profile row when a new auth user registers
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fallback_name text;
begin
  fallback_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Member'
  );

  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(fallback_name, 80),
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 5. Enable Row-Level Security
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;

-- Profiles RLS
drop policy if exists "Profiles readable by authenticated users" on public.profiles;
create policy "Profiles readable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Groups RLS
drop policy if exists "Authenticated users can view public or joined groups" on public.groups;
create policy "Authenticated users can view public or joined groups"
  on public.groups for select
  to authenticated
  using (
    not is_private
    or created_by = (select auth.uid())
    or private.is_group_member(id)
  );

drop policy if exists "Authenticated users can create groups" on public.groups;
create policy "Authenticated users can create groups"
  on public.groups for insert
  to authenticated
  with check ((select auth.uid()) = created_by);

drop policy if exists "Group owners can update their groups" on public.groups;
create policy "Group owners can update their groups"
  on public.groups for update
  to authenticated
  using ((select auth.uid()) = created_by)
  with check ((select auth.uid()) = created_by);

drop policy if exists "Group owners can delete their groups" on public.groups;
create policy "Group owners can delete their groups"
  on public.groups for delete
  to authenticated
  using ((select auth.uid()) = created_by);

-- Group Members RLS
drop policy if exists "Members can view membership of accessible groups" on public.group_members;
create policy "Members can view membership of accessible groups"
  on public.group_members for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_group_member(group_id)
    or exists (
      select 1
      from public.groups g
      where g.id = group_id
        and not g.is_private
    )
  );

drop policy if exists "Users can join public groups or owners can add initial membership" on public.group_members;
create policy "Users can join public groups or owners can add initial membership"
  on public.group_members for insert
  to authenticated
  with check (
    (
      user_id = (select auth.uid())
      and exists (
        select 1
        from public.groups g
        where g.id = group_id
          and not g.is_private
      )
    )
    or exists (
      select 1
      from public.groups g
      where g.id = group_id
        and g.created_by = (select auth.uid())
    )
  );

drop policy if exists "Users can leave or owners can remove members" on public.group_members;
create policy "Users can leave or owners can remove members"
  on public.group_members for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.groups g
      where g.id = group_id
        and g.created_by = (select auth.uid())
    )
  );
