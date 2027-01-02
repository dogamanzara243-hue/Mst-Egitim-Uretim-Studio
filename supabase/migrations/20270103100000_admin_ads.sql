-- Admin-managed promotional cards for MST Education Production Studio.

create table if not exists public.studio_ads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 120),
  description text not null default '' check (char_length(trim(description)) <= 500),
  image_url text not null check (image_url ~* '^https?://'),
  target_url text not null check (target_url ~* '^https?://'),
  placements text[] not null default array['home']::text[] check (
    cardinality(placements) > 0
    and placements <@ array['home','studio','presentation','designStudio','designWorkshop','announcements','about','contact']::text[]
  ),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists studio_ads_publication_idx
  on public.studio_ads using gin (placements);
create index if not exists studio_ads_status_created_idx
  on public.studio_ads (status, created_at desc);

alter table public.studio_ads enable row level security;

drop policy if exists "Published ads are visible to everyone" on public.studio_ads;
create policy "Published ads are visible to everyone"
  on public.studio_ads for select
  using (
    status = 'published'
    or exists (
      select 1 from public.studio_profiles profile
      where profile.user_id = auth.uid() and profile.role = 'admin'
    )
  );

drop policy if exists "Admins can create ads" on public.studio_ads;
create policy "Admins can create ads"
  on public.studio_ads for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.studio_profiles profile
      where profile.user_id = auth.uid() and profile.role = 'admin'
    )
  );

drop policy if exists "Admins can update ads" on public.studio_ads;
create policy "Admins can update ads"
  on public.studio_ads for update
  using (
    exists (
      select 1 from public.studio_profiles profile
      where profile.user_id = auth.uid() and profile.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.studio_profiles profile
      where profile.user_id = auth.uid() and profile.role = 'admin'
    )
  );

drop policy if exists "Admins can delete ads" on public.studio_ads;
create policy "Admins can delete ads"
  on public.studio_ads for delete
  using (
    exists (
      select 1 from public.studio_profiles profile
      where profile.user_id = auth.uid() and profile.role = 'admin'
    )
  );

grant select, insert, update, delete on public.studio_ads to authenticated;
grant select on public.studio_ads to anon;
