-- Portfolio V3 chat: passages to search, and usage counters for rate limits.
-- Run once in the Supabase SQL editor (or psql). Safe to re-run.

create extension if not exists vector;

-- Content passages (synced from the repo on each production deploy) and, from Plan 3,
-- learned answers (origin = 'learned'), which content sync never touches.
create table if not exists public.passages (
  id text primary key,
  origin text not null default 'content' check (origin in ('content', 'learned')),
  source_id text not null,
  title text not null,
  href text not null,
  heading text not null,
  text text not null,
  content_hash text not null,
  embedding vector(384) not null,
  updated_at timestamptz not null default now()
);

-- Rate-limit counters. Keys are HMAC hashes, never raw IPs or questions.
create table if not exists public.usage (
  key text not null,
  window_start timestamptz not null,
  count int not null,
  primary key (key, window_start)
);

-- Only the server (service role) may touch these tables: RLS on, no policies.
alter table public.passages enable row level security;
alter table public.usage enable row level security;

-- Cosine similarity search. A few hundred rows: an exact scan is fast, so no index.
create or replace function public.match_passages(query_embedding vector(384), match_count int default 8)
returns table (id text, origin text, source_id text, title text, href text, heading text, text text, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select p.id, p.origin, p.source_id, p.title, p.href, p.heading, p.text,
         1 - (p.embedding <=> query_embedding) as similarity
  from public.passages p
  order by p.embedding <=> query_embedding
  limit match_count;
$$;

-- One atomic statement: count this request in its window and say whether it's within the limit.
create or replace function public.bump_usage(p_key text, p_window_seconds int, p_limit int)
returns boolean
language sql volatile
set search_path = public
as $$
  insert into public.usage as u (key, window_start, count)
  values (p_key, to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds), 1)
  on conflict (key, window_start) do update set count = u.count + 1
  returning count <= p_limit;
$$;

create or replace function public.prune_usage()
returns void
language sql volatile
set search_path = public
as $$
  delete from public.usage where window_start < now() - interval '2 days';
$$;

revoke all on function public.match_passages(vector, int) from anon, authenticated;
revoke all on function public.bump_usage(text, int, int) from anon, authenticated;
revoke all on function public.prune_usage() from anon, authenticated;
