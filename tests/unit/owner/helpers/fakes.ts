import type { Discord, DiscordMessage } from "@/lib/discord/api";
import type { OwnerQuestion, OwnerStore } from "@/lib/owner/store";
import type { PassageRow } from "@/lib/rag/store";

/** In-memory OwnerStore. `nearest` lets a test say how similar the closest open question is. */
export function fakeOwnerStore(opts: { nearest?: number } = {}) {
  const questions = new Map<string, OwnerQuestion>();
  const usage = new Map<string, number>();
  const never: { question: string; origin: string; ownerQuestionId: string | null }[] = [];
  const learned = new Map<string, PassageRow>();
  let n = 0;
  const store: OwnerStore = {
    async neverShareScore() { return 0; },
    async nearestOpen() {
      const open = [...questions.values()].filter((q) => q.status === "waiting" || q.status === "pinged");
      return open.length && opts.nearest !== undefined ? { question: { ...open[0] }, similarity: opts.nearest } : null;
    },
    async addQuestion(q) {
      const id = `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
      const row: OwnerQuestion = { id, question: q.question, context: q.context, count: 1, status: "waiting", channelId: null, messageId: null, answer: null, createdAt: new Date(2026, 0, n).toISOString() };
      questions.set(id, row);
      return { ...row };
    },
    async incrementCount(id) {
      const q = questions.get(id);
      if (!q || (q.status !== "waiting" && q.status !== "pinged")) return null;
      q.count++;
      return { ...q };
    },
    async transition(id, expected, patch) {
      const q = questions.get(id);
      if (!q || q.status !== expected) return null;
      Object.assign(q, patch);
      return { ...q };
    },
    async getQuestion(id) { const q = questions.get(id); return q ? { ...q } : null; },
    async updateQuestion(id, patch) { const q = questions.get(id); if (q) Object.assign(q, patch); },
    async waiting(limit) { return [...questions.values()].filter((q) => q.status === "waiting").sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, limit).map((q) => ({ ...q })); },
    async countWaiting() { return [...questions.values()].filter((q) => q.status === "waiting").length; },
    async expireOld() { return 0; },
    async addNeverShare(r) { if (!never.some((x) => x.question === r.question)) never.push(r); },
    async removeNeverShareFor(id) { for (let i = never.length - 1; i >= 0; i--) if (never[i].ownerQuestionId === id) never.splice(i, 1); },
    async saveLearned(row) { learned.set(row.id, row); },
    async removeLearned(id) { learned.delete(id); },
    async bumpUsage(key, _w, limit) { const c = (usage.get(key) ?? 0) + 1; usage.set(key, c); return c <= limit; },
  };
  return { store, questions, usage, never, learned };
}

export function fakeDiscord(opts: { failDm?: boolean } = {}) {
  const dms: DiscordMessage[] = [];
  const edits: { channelId: string; messageId: string; m: DiscordMessage }[] = [];
  const originals: { token: string; m: DiscordMessage }[] = [];
  const discord: Discord = {
    async dmOwner(m) { if (opts.failDm) throw new Error("discord POST: 500"); dms.push(m); return { channelId: "dm1", messageId: `m${dms.length}` }; },
    async editMessage(channelId, messageId, m) { edits.push({ channelId, messageId, m }); },
    async editOriginal(token, m) { originals.push({ token, m }); },
  };
  return { discord, dms, edits, originals };
}

/** Collects deferred work so a test can run it after the "response". */
export function deferQueue() {
  const jobs: (() => Promise<void>)[] = [];
  return { defer: (w: () => Promise<void>) => { jobs.push(w); }, run: async () => { while (jobs.length) await jobs.shift()!(); }, jobs };
}
