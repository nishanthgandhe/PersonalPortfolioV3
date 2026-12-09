-- Portfolio V3, Plan 3: the ask-the-owner loop on Discord.
-- Run once in the Supabase SQL editor (or psql), after 0001_chat.sql. Safe to re-run.

-- Questions the chat couldn't answer that were passed to Nishanth. Nothing identifying the
-- visitor is stored: no IP, no user agent, no session id.
create table if not exists public.owner_questions (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  context text,                               -- the visitor's previous question, for follow-ups
  embedding vector(384) not null,
  count int not null default 1,               -- how many times it (or a near-duplicate) was asked
  status text not null default 'waiting' check (status in ('waiting', 'pinged', 'answered', 'never', 'ignored', 'expired')),
  channel_id text,                            -- the Discord DM holding this question, once sent
  message_id text,
  answer text,                                -- his answer, kept so Edit can prefill the form
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Topics that get "I don't know" with no ping: seeded private topics, plus "Don't share" presses.
create table if not exists public.never_share (
  id uuid primary key default gen_random_uuid(),
  question text not null unique,
  embedding vector(384) not null,
  origin text not null check (origin in ('seed', 'owner')),
  owner_question_id uuid references public.owner_questions(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.owner_questions enable row level security;
alter table public.never_share enable row level security;

-- Best similarity between a question and any never-share topic (0 when the list is empty).
create or replace function public.match_never_share(query_embedding vector(384))
returns float
language sql stable
set search_path = public, extensions
as $$
  select coalesce(max(1 - (n.embedding <=> query_embedding)), 0)::float from public.never_share n;
$$;

-- The closest question still waiting on him, for grouping near-duplicates into one ping.
create or replace function public.match_open_question(query_embedding vector(384))
returns table (id uuid, question text, context text, count int, status text, channel_id text, message_id text,
               answer text, created_at timestamptz, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select q.id, q.question, q.context, q.count, q.status, q.channel_id, q.message_id, q.answer, q.created_at,
         1 - (q.embedding <=> query_embedding) as similarity
  from public.owner_questions q
  where q.status in ('waiting', 'pinged')
  order by q.embedding <=> query_embedding
  limit 1;
$$;

-- Atomic "asked again": concurrent visitors can't lose a count, and an answered or closed question
-- is never counted into (no row comes back, so the caller treats the visitor's question as new).
create or replace function public.increment_owner_question(p_id uuid)
returns setof public.owner_questions
language sql volatile
set search_path = public
as $$
  update public.owner_questions set count = count + 1, updated_at = now() where id = p_id and status in ('waiting', 'pinged') returning *;
$$;

revoke all on function public.match_never_share(vector) from anon, authenticated;
revoke all on function public.match_open_question(vector) from anon, authenticated;
revoke all on function public.increment_owner_question(uuid) from anon, authenticated;
