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
      when 'docs'        then case
                                when nullif(d ->> 'viewer', '') is not null
                                  then d ->> 'viewer' = auth.uid()::text or own = auth.uid()
                                when public.my_role() = 'con' then own = auth.uid()
                                else public.my_role() in ('acc','pm')
                                     or coalesce(d ->> 'type','') not in ('Contract','Financial document','Billing document')
                              end
      when 'ann'         then true
      when 'assign'      then public.my_role() = 'pm'
      else false end
    end, false);
$$;

create or replace function public.project_people(p_project text)
returns table (id uuid, full_name text, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.role
  from public.profiles p
  where p.status = 'active'
    and public.can_see(p_project)
    and exists (select 1 from public.project_members m
                where m.project_id = p_project and m.user_id = p.id)
  union
  select p.id, p.full_name, p.role
  from public.profiles p
  where p.status = 'active'
    and p.role = 'acc'
    and public.can_see(p_project);
$$;
revoke all on function public.project_people(text) from public, anon;
grant execute on function public.project_people(text) to authenticated;

drop policy if exists "owners edit own announcements and documents" on public.records;
create policy "owners edit own announcements and documents" on public.records
  for update to authenticated
  using (module in ('ann', 'docs') and owner = auth.uid() and public.can_see(project_id))
  with check (module in ('ann', 'docs') and owner = auth.uid() and public.can_see(project_id));

drop policy if exists "documents read when signed in" on storage.objects;
drop policy if exists "documents read when the record allows it" on storage.objects;
create policy "documents read when the record allows it" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and (
      (storage.foldername(storage.objects.name))[1] = auth.uid()::text
      or public.my_role() = 'admin'
      or exists (
        select 1 from public.records r
        where r.module = 'docs'
          and r.data ->> 'path' = storage.objects.name
          and public.can_read(r.module, r.project_id, r.data, r.owner)
      )
    )
  );
