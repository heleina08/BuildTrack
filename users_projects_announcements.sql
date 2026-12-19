-- BuildTrack: connected users, project assignment, announcement delete.
-- Run after sql/updates.sql. Safe to run again.

-- 1. PROFILES: every account that signs up gets a row here automatically.
--    Purpose: one readable place for "who is this person, what role, which status".
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  email           text not null default '',
  full_name       text not null default '',
  role            text,                       -- set by the admin on approval
  requested_role  text,                       -- what the person asked for at sign up
  status          text not null default 'pending'
                  check (status in ('unconfirmed', 'pending', 'active')),
  created_at      timestamptz not null default now(),
  confirmed_at    timestamptz,
  last_sign_in_at timestamptz
);
create index if not exists profiles_role_idx on public.profiles (role);

create or replace function public.sync_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles
    (id, email, full_name, role, requested_role, status, created_at, confirmed_at, last_sign_in_at)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_app_meta_data ->> 'role',
    new.raw_user_meta_data ->> 'requested_role',
    case when new.email_confirmed_at is null then 'unconfirmed'
         when new.raw_app_meta_data ->> 'role' is null then 'pending'
         else 'active' end,
    new.created_at, new.email_confirmed_at, new.last_sign_in_at)
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    role = excluded.role,
    requested_role = excluded.requested_role,
    status = excluded.status,
    confirmed_at = excluded.confirmed_at,
    last_sign_in_at = excluded.last_sign_in_at;
  return new;
exception when others then
  return new; -- never block a sign up or a sign in because of this copy
end;
$$;

drop trigger if exists sync_profile on auth.users;
create trigger sync_profile
  after insert or update of email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, last_sign_in_at
  on auth.users
  for each row execute function public.sync_profile();

-- copy the accounts that already exist
insert into public.profiles
  (id, email, full_name, role, requested_role, status, created_at, confirmed_at, last_sign_in_at)
select u.id, coalesce(u.email, ''), coalesce(u.raw_user_meta_data ->> 'full_name', ''),
       u.raw_app_meta_data ->> 'role', u.raw_user_meta_data ->> 'requested_role',
       case when u.email_confirmed_at is null then 'unconfirmed'
            when u.raw_app_meta_data ->> 'role' is null then 'pending'
            else 'active' end,
       u.created_at, u.email_confirmed_at, u.last_sign_in_at
from auth.users u
on conflict (id) do update set
  email = excluded.email, full_name = excluded.full_name, role = excluded.role,
  requested_role = excluded.requested_role, status = excluded.status,
  confirmed_at = excluded.confirmed_at, last_sign_in_at = excluded.last_sign_in_at;

-- who may see whom: admin sees everyone, you see yourself, and project managers and
-- site engineers see the people on their own projects. Nobody can write from the app.
create or replace function public.can_see_user(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    uid = auth.uid()
    or public.my_role() = 'admin'
    or (public.my_role() in ('pm', 'eng') and exists (
          select 1
          from public.project_members a
          join public.project_members b on b.project_id = a.project_id
          where a.user_id = auth.uid() and b.user_id = uid)),
    false);
$$;

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

drop policy if exists "see people" on public.profiles;
create policy "see people" on public.profiles
  for select to authenticated
  using (public.can_see_user(id));

-- 2. PROJECT MEMBERS: project managers and site engineers can see who is on their projects.
drop policy if exists "see teammates" on public.project_members;
create policy "see teammates" on public.project_members
  for select to authenticated
  using (public.my_role() in ('pm', 'eng') and public.can_see(project_id));

-- 3. LINKS between the tables, so nothing points at a person or project that is gone.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'records_owner_fkey') then
    alter table public.records
      add constraint records_owner_fkey foreign key (owner) references auth.users (id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'activity_log_user_id_fkey') then
    alter table public.activity_log alter column user_id drop not null;
    alter table public.activity_log
      add constraint activity_log_user_id_fkey foreign key (user_id) references auth.users (id) on delete set null;
  end if;
end $$;

create index if not exists project_members_user_idx on public.project_members (user_id);
create index if not exists records_project_idx on public.records (project_id);
create index if not exists records_module_idx on public.records (module, project_id);
create index if not exists records_owner_idx on public.records (owner);

-- 4. TASKS can be given to one person (data.assignee) as well as to a role.
--    With no assignee, everyone in that role on the project sees it, as before.
create or replace function public.can_read(m text, pid text, d jsonb, own uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(case
    when public.my_role() = 'admin' then true
    when public.my_role() is null or pid is null or not public.can_see(pid) then false
    else case m
      when 'materials'   then public.my_role() in ('pm','eng','wh')
      when 'equipment'   then public.my_role() in ('pm','eng','eq')
      when 'expenses'    then public.my_role() in ('pm','acc')
      when 'purch'       then public.my_role() in ('pm','eng','wh','acc')
      when 'incidents'   then public.my_role() in ('pm','eng','safety')
      when 'safety'      then public.my_role() in ('pm','eng','safety')
      when 'tasks'       then public.my_role() = 'pm'
                              or (public.my_role() in ('eng','con')
                                  and d ->> 'who' = public.my_role()
                                  and coalesce(d ->> 'assignee', '') in ('', auth.uid()::text))
      when 'sched'       then public.my_role() in ('pm','eng','con')
      when 'sitereports' then public.my_role() in ('pm','eng')
                              or (public.my_role() = 'con' and own = auth.uid())
      when 'stock'       then public.my_role() in ('wh','pm')
      when 'eqlog'       then public.my_role() in ('pm','eng','eq')
      when 'bill'        then public.my_role() = 'acc'
                              or (public.my_role() = 'con' and own = auth.uid())
      when 'ledger'      then public.my_role() = 'acc'
      when 'docs'        then case when public.my_role() = 'con' then own = auth.uid()
                                   else public.my_role() in ('acc','pm')
                                        or coalesce(d ->> 'type','') not in ('Contract','Financial document','Billing document') end
      when 'ann'         then true
      when 'assign'      then public.my_role() = 'pm'
      else false end
    end, false);
$$;

create or replace function public.can_change(m text, pid text, d jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(case
    when public.my_role() = 'admin' then true
    when public.my_role() is null or pid is null or not public.can_see(pid) then false
    else case m
      when 'materials'   then public.my_role() = 'wh'
      when 'equipment'   then public.my_role() = 'eq'
                              or (public.my_role() in ('pm','eng') and d ->> 'status' = 'Requested')
      when 'expenses'    then public.my_role() = 'acc'
      when 'purch'       then public.my_role() = 'acc'
      when 'bill'        then public.my_role() = 'acc'
      when 'incidents'   then public.my_role() = 'safety'
      when 'safety'      then public.my_role() = 'safety'
      when 'tasks'       then public.my_role() = 'pm'
                              or (public.my_role() in ('eng','con')
                                  and d ->> 'who' = public.my_role()
                                  and coalesce(d ->> 'assignee', '') in ('', auth.uid()::text))
      when 'sched'       then public.my_role() = 'pm'
      when 'sitereports' then public.my_role() = 'pm'
      when 'assign'      then public.my_role() = 'pm'
      else false end
    end, false);
$$;

-- a task can only be given to someone who is on that project with the chosen role
create or replace function public.check_task_assignee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare a text := nullif(new.data ->> 'assignee', '');
begin
  if new.module = 'tasks' and a is not null then
    if not exists (
      select 1
      from public.project_members m
      join public.profiles p on p.id = m.user_id
      where m.project_id = new.project_id
        and m.user_id::text = a
        and p.role = new.data ->> 'who') then
      raise exception 'That person is not on this project with the chosen role.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists check_task_assignee on public.records;
create trigger check_task_assignee
  before insert or update on public.records
  for each row execute function public.check_task_assignee();

-- 5. ANNOUNCEMENTS: the admin can delete any (policy "admin deletes records");
--    a project manager can delete the announcements they posted themselves.
drop policy if exists "delete own announcements" on public.records;
create policy "delete own announcements" on public.records
  for delete to authenticated
  using (module = 'ann' and public.my_role() = 'pm' and owner = auth.uid() and public.can_see(project_id));
