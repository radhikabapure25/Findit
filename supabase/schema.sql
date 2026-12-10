-- FindIt Lost & Found PostgreSQL Schema for Supabase
-- Run this once in the Supabase SQL Editor for https://yqrhumxjrjbypwhlwugm.supabase.co

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('lost', 'found')),
  title text not null check (char_length(title) between 2 and 60),
  category text not null check (char_length(category) between 2 and 40),
  location text not null check (char_length(location) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  contact text not null check (char_length(contact) between 3 and 80),
  date_reported date not null,
  status text not null default 'open' check (status in ('open', 'returned')),
  returned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_items_status_type_created
  on public.items (status, type, created_at desc);

-- Enable Row Level Security (RLS)
alter table public.items enable row level security;

-- Public read policy for the Lost & Found directory
drop policy if exists "Public can view items" on public.items;
create policy "Public can view items"
  on public.items
  for select
  to anon, authenticated
  using (true);

-- Public insert policy restricted to valid initial open reports
drop policy if exists "Public can report open items" on public.items;
create policy "Public can report open items"
  on public.items
  for insert
  to anon, authenticated
  with check (status = 'open' and returned_at is null);

-- Public update policy for editing reports and marking items as returned
drop policy if exists "Public can update items" on public.items;
create policy "Public can update items"
  on public.items
  for update
  to anon, authenticated
  using (true)
  with check (status in ('open', 'returned'));

-- Public delete policy for removing reports
drop policy if exists "Public can delete items" on public.items;
create policy "Public can delete items"
  on public.items
  for delete
  to anon, authenticated
  using (true);

