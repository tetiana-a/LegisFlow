-- LegisFlow schema. Every tenant-owned row carries organization_id so multi-tenant use needs
-- no migration. RLS is enabled on every table; the law corpus is public read-only.

create extension if not exists vector;
create extension if not exists unaccent;

-- unaccent() is not IMMUTABLE, which generated columns and indexes require.
create or replace function f_unaccent(text) returns text
  language sql immutable parallel safe strict
  as $$ select public.unaccent('public.unaccent'::regdictionary, $1) $$;

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table memberships (
  organization_id uuid not null references organizations (id) on delete cascade,
  user_id uuid not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  primary key (organization_id, user_id)
);

-- Law corpus. organization_id null = public pack shipped with LegisFlow; a value = a private pack.
create table sources (
  id text primary key,
  organization_id uuid references organizations (id) on delete cascade,
  title text not null,
  url text not null,
  version_date date not null,
  licence text not null,
  pack text not null,
  ingested_at timestamptz not null default now()
);

create table chunks (
  id text primary key,
  source_id text not null references sources (id) on delete cascade,
  section text not null,
  paragraph text,
  heading text,
  path text[] not null default '{}',
  text text not null,
  url text not null,
  ordinal int not null,
  embedding vector(384) not null,
  tsv tsvector generated always as (
    to_tsvector('simple', f_unaccent(coalesce(heading, '') || ' ' || text))
  ) stored
);
create index chunks_source_section on chunks (source_id, section);
create index chunks_tsv on chunks using gin (tsv);
create index chunks_embedding on chunks using hnsw (embedding vector_cosine_ops);

-- One row per cited section, derived from its paragraphs.
create view sections with (security_invoker = true) as
  select source_id || ':' || section as id, source_id, section, min(heading) as heading,
         min(url) as url, count(*) as paragraphs
  from chunks group by source_id, section;

create table analyses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  user_id uuid not null,
  document_name text,
  result jsonb not null, -- findings and citations only; document text is never stored here
  created_at timestamptz not null default now()
);

create table usage_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references organizations (id) on delete cascade,
  kind text not null check (kind in ('analysis', 'search')),
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  created_at timestamptz not null default now()
);

create table eval_runs (
  id bigint generated always as identity primary key,
  git_sha text not null,
  metrics jsonb not null,
  created_at timestamptz not null default now()
);

alter table organizations enable row level security;
alter table memberships enable row level security;
alter table sources enable row level security;
alter table chunks enable row level security;
alter table analyses enable row level security;
alter table usage_events enable row level security;
alter table eval_runs enable row level security;

create or replace function is_member(org uuid) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from memberships where organization_id = org and user_id = auth.uid()) $$;

create policy "members read their organizations" on organizations for select using (is_member(id));
create policy "members read memberships" on memberships for select using (is_member(organization_id));
create policy "public or own sources" on sources for select
  using (organization_id is null or is_member(organization_id));
create policy "chunks follow sources" on chunks for select
  using (exists (select 1 from sources s where s.id = source_id
                 and (s.organization_id is null or is_member(s.organization_id))));
create policy "members read analyses" on analyses for select using (is_member(organization_id));
create policy "members save analyses" on analyses for insert
  with check (is_member(organization_id) and user_id = auth.uid());
create policy "authors delete analyses" on analyses for delete using (user_id = auth.uid());
create policy "members read usage" on usage_events for select using (is_member(organization_id));
-- eval_runs, and all writes to the corpus and usage, go through the service role only (no policy).
