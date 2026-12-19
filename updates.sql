-- BuildTrack updates.
-- Paste this whole file into the Supabase SQL Editor and press Run (once).
-- It is safe to run again.

-- 1. Activity log: powers "Recent activity", the Audit log and the user pages.
create table if not exists public.activity_log (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid(),
  user_email  text not null default '',
  user_name   text not null default '',
  role        text not null default '',
  action      text not null,
  detail      text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists activity_log_user_idx on public.activity_log (user_email, created_at desc);
create index if not exists activity_log_time_idx on public.activity_log (created_at desc);

alter table public.activity_log enable row level security;

drop policy if exists "activity insert own" on public.activity_log;
create policy "activity insert own" on public.activity_log
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "activity read own or admin" on public.activity_log;
create policy "activity read own or admin" on public.activity_log
  for select to authenticated
  using (user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

grant select, insert on public.activity_log to authenticated;

-- 2. Account list for the admin (Admin > Users).
create or replace function public.list_accounts()
returns table (
  id uuid, email text, full_name text, role text,
  created_at timestamptz, last_sign_in_at timestamptz
)
language sql
security definer
set search_path = public, auth
as $$
  select u.id,
         u.email::text,
         coalesce(u.raw_user_meta_data ->> 'full_name', '')::text,
         coalesce(u.raw_app_meta_data ->> 'role', '')::text,
         u.created_at,
         u.last_sign_in_at
  from auth.users u
  where (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  order by u.created_at;
$$;
revoke all on function public.list_accounts() from public, anon;
grant execute on function public.list_accounts() to authenticated;

-- 3. Old passwords can never be used again.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.password_history (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  hash        text not null,
  created_at  timestamptz not null default now()
);
alter table public.password_history enable row level security; -- no policies: only the functions below can read it

-- every time a password changes, keep the old (already scrambled) one
create or replace function public.remember_old_password()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password
     and coalesce(old.encrypted_password, '') <> '' then
    insert into public.password_history (user_id, hash) values (old.id, old.encrypted_password);
  end if;
  return new;
end;
$$;

drop trigger if exists remember_old_password on auth.users;
create trigger remember_old_password
  before update of encrypted_password on auth.users
  for each row execute function public.remember_old_password();

-- true when the person is already using, or ever used, this password
create or replace function public.password_was_used(new_password text)
returns boolean
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  cur text;
begin
  if auth.uid() is null then
    return false;
  end if;
  select encrypted_password into cur from auth.users where id = auth.uid();
  if coalesce(cur, '') <> '' and crypt(new_password, cur) = cur then
    return true;
  end if;
  return exists (
    select 1 from public.password_history h
    where h.user_id = auth.uid() and crypt(new_password, h.hash) = h.hash
  );
end;
$$;
revoke all on function public.password_was_used(text) from public, anon;
grant execute on function public.password_was_used(text) to authenticated;

-- 4. Storage for uploaded documents (PDF, PNG, JPG, DOCX, XLSX up to 5 MB).
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 5242880)
on conflict (id) do update set file_size_limit = 5242880, public = false;

drop policy if exists "documents upload to own folder" on storage.objects;
create policy "documents upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documents read when signed in" on storage.objects;
create policy "documents read when signed in" on storage.objects
  for select to authenticated
  using (bucket_id = 'documents');
