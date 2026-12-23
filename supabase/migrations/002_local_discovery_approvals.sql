alter table public.groups
  add column if not exists requires_approval boolean not null default true,
  add column if not exists location_name text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (group_id, user_id)
);
create index if not exists idx_group_join_requests_owner_queue on public.group_join_requests(group_id, status, created_at);
alter table public.group_join_requests enable row level security;

drop policy if exists "Members and requesters can view join requests" on public.group_join_requests;
create policy "Members and requesters can view join requests" on public.group_join_requests for select to authenticated
using (user_id = (select auth.uid()) or exists (select 1 from public.groups g where g.id = group_id and g.created_by = (select auth.uid())));

drop policy if exists "Users can request to join visible circles" on public.group_join_requests;
create policy "Users can request to join visible circles" on public.group_join_requests for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.groups g where g.id = group_id and not g.is_private));

drop policy if exists "Owners can review join requests" on public.group_join_requests;
create policy "Owners can review join requests" on public.group_join_requests for update to authenticated
using (user_id = (select auth.uid()) or exists (select 1 from public.groups g where g.id = group_id and g.created_by = (select auth.uid())))
with check ((user_id = (select auth.uid()) and status = 'pending') or exists (select 1 from public.groups g where g.id = group_id and g.created_by = (select auth.uid())));

drop policy if exists "Users can join public groups or owners can add initial membership" on public.group_members;
create policy "Users can join open groups or owners can add initial membership" on public.group_members for insert to authenticated
with check (
  (user_id = (select auth.uid()) and exists (select 1 from public.groups g where g.id = group_id and not g.is_private and (not g.requires_approval or g.created_by = (select auth.uid()))))
  or exists (select 1 from public.groups g where g.id = group_id and g.created_by = (select auth.uid()))
);
