// @vitest-environment node
import fs from "node:fs";
import { expect, test } from "vitest";

const sql = fs.readFileSync("supabase/migrations/0002_owner_loop.sql", "utf8").replace(/\s+/g, " ");

test("both tables exist with row level security on", () => {
  for (const t of ["owner_questions", "never_share"]) {
    expect(sql).toMatch(new RegExp(`create table if not exists public\\.${t} \\(`));
    expect(sql).toContain(`alter table public.${t} enable row level security`);
  }
});

test("question status allows exactly the six states", () => {
  const m = sql.match(/status text not null default 'waiting' check \(status in \(([^)]*)\)\)/);
  expect(m).not.toBeNull();
  expect(m![1].split(",").map((s) => s.trim().replace(/'/g, "")).sort()).toEqual(["answered", "expired", "ignored", "never", "pinged", "waiting"]);
});

test("never-share questions are unique and both embeddings are 384-dim", () => {
  expect(sql).toMatch(/question text not null unique/);
  expect(sql.match(/embedding vector\(384\) not null/g)).toHaveLength(2);
});

test("both match functions exist and are closed to anon and authenticated", () => {
  for (const f of ["match_never_share", "match_open_question"]) {
    expect(sql).toMatch(new RegExp(`create or replace function public\\.${f}\\(query_embedding vector\\(384\\)\\)`));
    expect(sql).toContain(`revoke all on function public.${f}(vector) from anon, authenticated`);
  }
});

test("'asked again' only counts questions still open", () => {
  expect(sql).toMatch(/update public\.owner_questions set count = count \+ 1, updated_at = now\(\) where id = p_id and status in \('waiting', 'pinged'\) returning \*/);
});
