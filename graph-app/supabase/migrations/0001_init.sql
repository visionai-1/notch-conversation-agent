create extension if not exists pgcrypto;

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null unique,
  tags text[] not null default '{}',
  content text not null default ''
);
create index notes_tags_gin on public.notes using gin (tags);

create table public.links (
  src uuid not null references public.notes(id) on delete cascade,
  dst uuid not null references public.notes(id) on delete cascade,
  primary key (src, dst)
);
create index links_src_idx on public.links(src);
create index links_dst_idx on public.links(dst);

alter table public.notes enable row level security;
alter table public.links enable row level security;
create policy notes_read on public.notes for select using (true);
create policy links_read on public.links for select using (true);
