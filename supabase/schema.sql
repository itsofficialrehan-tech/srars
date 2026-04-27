-- SRAS Supabase schema + RLS
-- Run this in Supabase SQL Editor

create extension if not exists "pgcrypto";

-- =========================
-- PROFILES
-- =========================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'User',
  role text not null check (role in ('ngo', 'volunteer')) default 'volunteer',
  skills text[] not null default '{}',
  experience text not null default '',
  photo_url text,
  is_online boolean not null default false,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check (id = auth.uid());

-- =========================
-- TASKS
-- =========================
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  location text not null,
  priority text not null default 'medium',
  status text not null default 'open',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  skills text[] not null default '{}',
  volunteers_needed int not null default 3
);

alter table public.tasks enable row level security;

drop policy if exists "tasks_select_all_auth" on public.tasks;
create policy "tasks_select_all_auth"
on public.tasks for select
to authenticated
using (true);

drop policy if exists "tasks_insert_ngo_own" on public.tasks;
create policy "tasks_insert_ngo_own"
on public.tasks for insert
to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'ngo'
  )
);

drop policy if exists "tasks_update_ngo_own" on public.tasks;
create policy "tasks_update_ngo_own"
on public.tasks for update
to authenticated
using (
  created_by = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'ngo'
  )
)
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'ngo'
  )
);

drop policy if exists "tasks_delete_ngo_own" on public.tasks;
create policy "tasks_delete_ngo_own"
on public.tasks for delete
to authenticated
using (
  created_by = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'ngo'
  )
);

-- =========================
-- TASK ASSIGNMENTS
-- =========================
create table if not exists public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('accepted', 'pending')) default 'pending',
  created_at timestamptz not null default now(),
  unique (task_id, user_id)
);

alter table public.task_assignments enable row level security;

drop policy if exists "assignments_select_own" on public.task_assignments;
create policy "assignments_select_own"
on public.task_assignments for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "assignments_insert_volunteer_own" on public.task_assignments;
create policy "assignments_insert_volunteer_own"
on public.task_assignments for insert
to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'volunteer'
  )
);

-- =========================
-- CHATS
-- =========================
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('private', 'group')) default 'private',
  name text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_members (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (chat_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.chats enable row level security;
alter table public.chat_members enable row level security;
alter table public.messages enable row level security;

drop policy if exists "chats_select_member" on public.chats;
create policy "chats_select_member"
on public.chats for select
to authenticated
using (
  exists (
    select 1 from public.chat_members cm
    where cm.chat_id = chats.id and cm.user_id = auth.uid()
  )
);

drop policy if exists "chats_insert_any_auth" on public.chats;
create policy "chats_insert_any_auth"
on public.chats for insert
to authenticated
with check (true);

drop policy if exists "chat_members_select_member" on public.chat_members;
create policy "chat_members_select_member"
on public.chat_members for select
to authenticated
using (
  user_id = auth.uid() or exists (
    select 1 from public.chat_members cm
    where cm.chat_id = chat_members.chat_id and cm.user_id = auth.uid()
  )
);

drop policy if exists "chat_members_insert_auth" on public.chat_members;
create policy "chat_members_insert_auth"
on public.chat_members for insert
to authenticated
with check (true);

drop policy if exists "chat_members_delete_auth" on public.chat_members;
create policy "chat_members_delete_auth"
on public.chat_members for delete
to authenticated
using (
  user_id = auth.uid() or exists (
    select 1 from public.chats c where c.id = chat_members.chat_id and c.created_by = auth.uid()
  )
);

drop policy if exists "messages_select_member" on public.messages;
create policy "messages_select_member"
on public.messages for select
to authenticated
using (
  exists (
    select 1 from public.chat_members cm
    where cm.chat_id = messages.chat_id and cm.user_id = auth.uid()
  )
);

drop policy if exists "messages_insert_member" on public.messages;
create policy "messages_insert_member"
on public.messages for insert
to authenticated
with check (
  sender_id = auth.uid() and exists (
    select 1 from public.chat_members cm
    where cm.chat_id = messages.chat_id and cm.user_id = auth.uid()
  )
);

