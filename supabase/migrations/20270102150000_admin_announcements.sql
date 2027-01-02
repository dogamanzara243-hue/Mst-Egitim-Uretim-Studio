-- Admin-managed announcements for MST Education Production Studio.
-- Apply this migration in the Supabase SQL Editor before enabling the UI.

create table if not exists public.studio_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 160),
  body text not null check (char_length(trim(body)) between 5 and 5000),
  category text not null default 'Bilgi' check (category in ('Sistem', 'Bilgi', 'Eğitim', 'Bakım')),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists studio_announcements_publication_idx
  on public.studio_announcements (status, published_at desc, created_at desc);

alter table public.studio_announcements enable row level security;

drop policy if exists "Published announcements are visible to everyone" on public.studio_announcements;
create policy "Published announcements are visible to everyone"
  on public.studio_announcements
  for select
  using (
    status = 'published'
    or exists (
      select 1
      from public.studio_profiles profile
      where profile.user_id = auth.uid()
        and profile.role = 'admin'
    )
  );

drop policy if exists "Admins can create announcements" on public.studio_announcements;
create policy "Admins can create announcements"
  on public.studio_announcements
  for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1
      from public.studio_profiles profile
      where profile.user_id = auth.uid()
        and profile.role = 'admin'
    )
  );

drop policy if exists "Admins can update announcements" on public.studio_announcements;
create policy "Admins can update announcements"
  on public.studio_announcements
  for update
  using (
    exists (
      select 1
      from public.studio_profiles profile
      where profile.user_id = auth.uid()
        and profile.role = 'admin'
    )
  )
  with check (
    exists (
      select 1
      from public.studio_profiles profile
      where profile.user_id = auth.uid()
        and profile.role = 'admin'
    )
  );

drop policy if exists "Admins can delete announcements" on public.studio_announcements;
create policy "Admins can delete announcements"
  on public.studio_announcements
  for delete
  using (
    exists (
      select 1
      from public.studio_profiles profile
      where profile.user_id = auth.uid()
        and profile.role = 'admin'
    )
  );

grant select, insert, update, delete on public.studio_announcements to authenticated;
grant select on public.studio_announcements to anon;
