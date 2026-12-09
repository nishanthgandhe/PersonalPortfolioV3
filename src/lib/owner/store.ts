import { createClient } from "@supabase/supabase-js";
import type { PassageRow } from "@/lib/rag/store";

export type QuestionStatus = "waiting" | "pinged" | "answered" | "never" | "ignored" | "expired";

export type OwnerQuestion = {
  id: string;
  question: string;
  context: string | null;
  count: number;
  status: QuestionStatus;
  channelId: string | null;
  messageId: string | null;
  answer: string | null;
  createdAt: string;
};

export type OwnerStore = {
  /** Best similarity to any never-share topic; 0 when the list is empty. */
  neverShareScore(vec: number[]): Promise<number>;
  /** The closest question still waiting on him (waiting or pinged). */
  nearestOpen(vec: number[]): Promise<{ question: OwnerQuestion; similarity: number } | null>;
  addQuestion(q: { question: string; context: string | null; embedding: number[] }): Promise<OwnerQuestion>;
  /** Counts another ask of a still-open question; null if it's no longer open. */
  incrementCount(id: string): Promise<OwnerQuestion | null>;
  /** Compare-and-set: applies `patch` only if the status is still `expected`; null otherwise. */
  transition(id: string, expected: QuestionStatus, patch: Partial<Pick<OwnerQuestion, "status" | "answer">>): Promise<OwnerQuestion | null>;
  getQuestion(id: string): Promise<OwnerQuestion | null>;
  updateQuestion(id: string, patch: Partial<Pick<OwnerQuestion, "status" | "channelId" | "messageId" | "answer">>): Promise<void>;
  /** Oldest first. */
  waiting(limit: number): Promise<OwnerQuestion[]>;
  countWaiting(): Promise<number>;
  /** Marks waiting questions older than this as expired; returns how many. */
  expireOld(maxAgeDays: number): Promise<number>;
  addNeverShare(n: { question: string; embedding: number[]; origin: "seed" | "owner"; ownerQuestionId: string | null }): Promise<void>;
  removeNeverShareFor(ownerQuestionId: string): Promise<void>;
  saveLearned(row: PassageRow): Promise<void>;
  removeLearned(id: string): Promise<void>;
  bumpUsage(key: string, windowSeconds: number, limit: number): Promise<boolean>;
};

type Row = {
  id: string; question: string; context: string | null; count: number; status: QuestionStatus;
  channel_id: string | null; message_id: string | null; answer: string | null; created_at: string;
};

const COLUMNS = "id, question, context, count, status, channel_id, message_id, answer, created_at";

function toQuestion(r: Row): OwnerQuestion {
  return { id: r.id, question: r.question, context: r.context, count: r.count, status: r.status,
    channelId: r.channel_id, messageId: r.message_id, answer: r.answer, createdAt: r.created_at };
}

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`supabase ${what}: ${error?.message ?? "unknown error"}`);
}

/** Same pattern as the chat store: service-role client, every call gives up after `timeoutMs`. */
export function createOwnerStore(url: string, serviceKey: string, opts: { timeoutMs?: number } = {}): OwnerStore {
  const timeoutMs = opts.timeoutMs ?? 5000;
  const timedFetch: typeof fetch = (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs);
    return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
  };
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: timedFetch } });
  const questions = () => db.from("owner_questions");

  return {
    async neverShareScore(vec) {
      const { data, error } = await db.rpc("match_never_share", { query_embedding: vec });
      if (error) fail("neverShareScore", error);
      return typeof data === "number" ? data : 0;
    },
    async nearestOpen(vec) {
      const { data, error } = await db.rpc("match_open_question", { query_embedding: vec });
      if (error) fail("nearestOpen", error);
      const row = (data as (Row & { similarity: number })[] | null)?.[0];
      return row ? { question: toQuestion(row), similarity: row.similarity } : null;
    },
    async addQuestion(q) {
      const { data, error } = await questions().insert({ question: q.question, context: q.context, embedding: q.embedding }).select(COLUMNS).single();
      if (error || !data) fail("addQuestion", error);
      return toQuestion(data as Row);
    },
    async incrementCount(id) {
      const { data, error } = await db.rpc("increment_owner_question", { p_id: id });
      if (error) fail("incrementCount", error);
      const row = (data as Row[] | null)?.[0];
      return row ? toQuestion(row) : null;
    },
    async transition(id, expected, patch) {
      const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.status !== undefined) row.status = patch.status;
      if (patch.answer !== undefined) row.answer = patch.answer;
      // One UPDATE … WHERE status = expected: two taps can't both win.
      const { data, error } = await questions().update(row).eq("id", id).eq("status", expected).select(COLUMNS).maybeSingle();
      if (error) fail("transition", error);
      return data ? toQuestion(data as Row) : null;
    },
    async getQuestion(id) {
      const { data, error } = await questions().select(COLUMNS).eq("id", id).maybeSingle();
      if (error) fail("getQuestion", error);
      return data ? toQuestion(data as Row) : null;
    },
    async updateQuestion(id, patch) {
      const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.status !== undefined) row.status = patch.status;
      if (patch.channelId !== undefined) row.channel_id = patch.channelId;
      if (patch.messageId !== undefined) row.message_id = patch.messageId;
      if (patch.answer !== undefined) row.answer = patch.answer;
      const { error } = await questions().update(row).eq("id", id);
      if (error) fail("updateQuestion", error);
    },
    async waiting(limit) {
      const { data, error } = await questions().select(COLUMNS).eq("status", "waiting").order("created_at", { ascending: true }).limit(limit);
      if (error) fail("waiting", error);
      return (data as Row[]).map(toQuestion);
    },
    async countWaiting() {
      const { count, error } = await questions().select("id", { count: "exact", head: true }).eq("status", "waiting");
      if (error) fail("countWaiting", error);
      return count ?? 0;
    },
    async expireOld(maxAgeDays) {
      const cutoff = new Date(Date.now() - maxAgeDays * 86_400_000).toISOString();
      const { data, error } = await questions().update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("status", "waiting").lt("created_at", cutoff).select("id");
      if (error) fail("expireOld", error);
      return data?.length ?? 0;
    },
    async addNeverShare(n) {
      const { error } = await db.from("never_share").upsert(
        { question: n.question, embedding: n.embedding, origin: n.origin, owner_question_id: n.ownerQuestionId },
        { onConflict: "question" });
      if (error) fail("addNeverShare", error);
    },
    async removeNeverShareFor(ownerQuestionId) {
      const { error } = await db.from("never_share").delete().eq("owner_question_id", ownerQuestionId);
      if (error) fail("removeNeverShareFor", error);
    },
    async saveLearned({ sourceId, ...r }) {
      const { error } = await db.from("passages").upsert({ ...r, source_id: sourceId, origin: "learned", updated_at: new Date().toISOString() });
      if (error) fail("saveLearned", error);
    },
    async removeLearned(id) {
      const { error } = await db.from("passages").delete().eq("id", id).eq("origin", "learned");
      if (error) fail("removeLearned", error);
    },
    async bumpUsage(key, windowSeconds, limit) {
      const { data, error } = await db.rpc("bump_usage", { p_key: key, p_window_seconds: windowSeconds, p_limit: limit });
      if (error) fail("bumpUsage", error);
      return data === true;
    },
  };
}
