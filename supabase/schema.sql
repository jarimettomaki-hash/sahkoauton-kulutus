-- Suorita uuden Supabase-projektin SQL Editorissa.
begin;
create table if not exists public.ev_accounts (
  owner_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  revision bigint not null default 1 check (revision >= 1),
  records jsonb not null default '[]'::jsonb check (jsonb_typeof(records) = 'array'),
  vehicles jsonb not null default '[]'::jsonb check (jsonb_typeof(vehicles) = 'array'),
  updated_at timestamptz not null default now()
);
alter table public.ev_accounts enable row level security;
revoke all on public.ev_accounts from public, anon, authenticated;
grant select, insert, update on public.ev_accounts to authenticated;
drop policy if exists ev_read_own on public.ev_accounts;
create policy ev_read_own on public.ev_accounts for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists ev_insert_own on public.ev_accounts;
create policy ev_insert_own on public.ev_accounts for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists ev_update_own on public.ev_accounts;
create policy ev_update_own on public.ev_accounts for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
commit;
