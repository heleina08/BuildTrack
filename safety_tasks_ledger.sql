-- BuildTrack: Safety Officer documents, tasks for every role, read-only ledger.
-- Run after sql/users_projects_announcements.sql. Paste the whole file in the Supabase
-- SQL Editor and press Run. It is safe to run again.

-- 1. TASKS can be for any role, or for all roles ('all'), and for one person.
--    Every role that can see a task can also update its progress.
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
                              or (d ->> 'who' in (public.my_role(), 'all')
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
                              or (d ->> 'who' in (public.my_role(), 'all')
                                  and coalesce(d ->> 'assignee', '') in ('', auth.uid()::text))
      when 'sched'       then public.my_role() = 'pm'
      when 'sitereports' then public.my_role() = 'pm'
      when 'assign'      then public.my_role() = 'pm'
      else false end
    end, false);
$$;


-- a task given to one person must go to someone with the chosen role (any role when the task
-- is for all roles) who is on the project. The admin and accountant work on every project.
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
      from public.profiles p
      where p.id::text = a
        and p.status = 'active'
        and (new.data ->> 'who' = 'all' or p.role = new.data ->> 'who')
        and (p.role in ('admin', 'acc')
             or exists (select 1 from public.project_members m
                        where m.project_id = new.project_id and m.user_id = p.id))) then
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

-- project managers can pick the accountant (who is on no project) when giving out a task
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
          where a.user_id = auth.uid() and b.user_id = uid))
    or (public.my_role() = 'pm' and exists (
          select 1 from public.profiles p where p.id = uid and p.role = 'acc')),
    false);
$$;

-- 2. SAFETY OFFICER documents: the Safety Officer may file these document types on
--    projects they are assigned to. Their own folder in storage is already allowed
--    (sql/updates.sql, section 4).
drop policy if exists "safety files safety documents" on public.records;
create policy "safety files safety documents" on public.records
  for insert to authenticated
  with check (
    module = 'docs'
    and public.my_role() = 'safety'
    and owner = auth.uid()
    and public.can_see(project_id)
    and data ->> 'type' in (
      'Incident photo', 'Incident report', 'Inspection report', 'Hazard report',
      'Safety violation notice', 'Corrective action record', 'Toolbox talk record',
      'Safety permit or certificate')
  );

-- project managers may create tasks on their projects
drop policy if exists "pm creates tasks" on public.records;
create policy "pm creates tasks" on public.records
  for insert to authenticated
  with check (
    module = 'tasks'
    and public.my_role() = 'pm'
    and owner = auth.uid()
    and public.can_see(project_id)
  );

-- 3. LEDGER is a log built by the app from Expenses and Billing. Nobody can write to it.
create or replace function public.block_ledger_writes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.module = 'ledger' then
    raise exception 'The ledger is built from Expenses and Billing and cannot be edited.';
  end if;
  return new;
end;
$$;

drop trigger if exists block_ledger_writes on public.records;
create trigger block_ledger_writes
  before insert or update on public.records
  for each row execute function public.block_ledger_writes();

-- 4. CHECK (optional). Run these on their own to see what is in place:
--    select policyname, cmd from pg_policies where tablename = 'records' order by cmd, policyname;
--    select module, count(*) from public.records group by module order by module;
--    (old hand-typed ledger rows, if any, are kept in the table but no longer shown)
