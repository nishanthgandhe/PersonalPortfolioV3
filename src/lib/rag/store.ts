import { createClient } from "@supabase/supabase-js";
import type { Passage } from "./passages";

export type Match = Passage & { origin: "content" | "learned"; similarity: number };
export type PassageRow = Passage & { content_hash: string; embedding: number[] };

export type Store = {
  search(vec: number[], k: number): Promise<Match[]>;
  existingContent(): Promise<{ id: string; content_hash: string }[]>;
  upsert(rows: PassageRow[]): Promise<void>;
  remove(ids: string[]): Promise<void>;
  bumpUsage(key: string, windowSeconds: number, limit: number): Promise<boolean>;
  ping(): Promise<void>;
};

type MatchRow = { id: string; origin: "content" | "learned"; source_id: string; title: string; href: string; heading: string; text: string; similarity: number };

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`supabase ${what}: ${error?.message ?? "unknown error"}`);
}

/** Every database call gives up after `timeoutMs`, so a slow (not paused) Supabase can't hang the chat. */
export function createStore(url: string, serviceKey: string, opts: { timeoutMs?: number } = {}): Store {
  const timeoutMs = opts.timeoutMs ?? 5000;
  const timedFetch: typeof fetch = (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs);
    return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
  };
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: timedFetch } });
  return {
    async search(vec, k) {
      const { data, error } = await db.rpc("match_passages", { query_embedding: vec, match_count: k });
      if (error) fail("search", error);
      return (data as MatchRow[]).map(({ source_id, ...r }) => ({ ...r, sourceId: source_id }));
    },
    async existingContent() {
      // Only content rows: learned answers (Plan 3) must never be scheduled for removal by a sync.
      const { data, error } = await db.from("passages").select("id, content_hash").eq("origin", "content");
      if (error) fail("existingContent", error);
      return data ?? [];
    },
    async upsert(rows) {
      for (let i = 0; i < rows.length; i += 100) {
        const batch = rows.slice(i, i + 100).map(({ sourceId, ...r }) => ({
          ...r, source_id: sourceId, origin: "content", updated_at: new Date().toISOString(),
        }));
        const { error } = await db.from("passages").upsert(batch);
        if (error) fail("upsert", error);
      }
    },
    async remove(ids) {
      if (!ids.length) return;
      const { error } = await db.from("passages").delete().in("id", ids).eq("origin", "content");
      if (error) fail("remove", error);
    },
    async bumpUsage(key, windowSeconds, limit) {
      const { data, error } = await db.rpc("bump_usage", { p_key: key, p_window_seconds: windowSeconds, p_limit: limit });
      if (error) fail("bumpUsage", error);
      return data === true;
    },
    async ping() {
      const { error } = await db.from("passages").select("id").limit(1);
      if (error) fail("ping", error);
      const pruned = await db.rpc("prune_usage");
      if (pruned.error) fail("prune", pruned.error);
    },
  };
}
