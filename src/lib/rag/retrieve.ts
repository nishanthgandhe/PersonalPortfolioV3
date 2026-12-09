import type { Source, Turn } from "@/lib/chat/protocol";
import type { Match, PassageRow } from "./store";

/** Top similarity a question needs before the chat answers it at all. Measured in Task 4 of Plan 2. */
// A floor, not a judge: real questions and off-topic ones overlap between ~0.50 and 0.60 with this
// model, so below 0.50 is "nothing here at all" and everything else goes to the model, whose rules
// decline what the notes don't cover (eval:chat checks that).
export const RELEVANCE_THRESHOLD = 0.5;
const SEARCH_K = 12;
const PER_SOURCE = 3;
const KEEP = 6;

/** The previous visitor question plus this one, so follow-ups like "what stack did it use?" still find their topic. */
export function retrievalQuery(question: string, history: Turn[]): string {
  const prev = previousQuestion(question, history);
  return prev ? `${prev}\n${question}` : question;
}

/** The visitor's last different question, if any. */
export function previousQuestion(question: string, history: Turn[]): string | null {
  return [...history].reverse().find((t) => t.role === "user" && t.content.trim() !== question.trim())?.content ?? null;
}

export type RetrieveDeps = {
  embed: (q: string) => Promise<number[]>;
  search: (v: number[], k: number) => Promise<Match[]>;
};

/**
 * Follow-ups ("what stack did it use?") need the previous question to know what "it" is, but a new
 * topic ("whats his linkedin" after interests) must not be dragged back to the old one. So both are
 * searched and merged, and the joined search's scores carry a small penalty so the question as asked
 * wins whenever it finds something on its own.
 */
export const FOLLOWUP_PENALTY = 0.05;

export async function retrieve(question: string, history: Turn[], deps: RetrieveDeps) {
  const joined = retrievalQuery(question, history);
  const questionVec = await deps.embed(question);
  const own = await deps.search(questionVec, SEARCH_K);
  const found = joined === question ? own : mergeBest(own, (await deps.search(await deps.embed(joined), SEARCH_K))
    .map((m) => ({ ...m, similarity: m.similarity - FOLLOWUP_PENALTY })));
  const per = new Map<string, number>();
  const matches: Match[] = [];
  for (const m of found) {
    const n = per.get(m.sourceId) ?? 0;
    if (n >= PER_SOURCE) continue;
    per.set(m.sourceId, n + 1);
    matches.push(m);
    if (matches.length === KEEP) break;
  }
  return { matches, confident: (matches[0]?.similarity ?? 0) >= RELEVANCE_THRESHOLD, questionVec };
}

/** Each passage once, at its better score, best first. */
function mergeBest(a: Match[], b: Match[]): Match[] {
  const best = new Map<string, Match>();
  for (const m of [...a, ...b]) {
    const seen = best.get(m.id);
    if (!seen || m.similarity > seen.similarity) best.set(m.id, m);
  }
  return [...best.values()].sort((x, y) => y.similarity - x.similarity);
}

/** One source per link, using its best passage, without the "Title — Heading" context line. */
/** Sources scoring more than this below the best match are context for the model, not citations. */
export const SOURCE_GAP = 0.06;

export function toSources(matches: Match[]): Source[] {
  const seen = new Set<string>();
  const out: Source[] = [];
  const best = Math.max(...matches.map((m) => m.similarity));
  for (const m of matches) {
    if (seen.has(m.href) || m.similarity < best - SOURCE_GAP) continue;
    seen.add(m.href);
    out.push({ id: m.id, title: m.title, href: m.href, passage: m.text.slice(m.text.indexOf("\n") + 1) });
  }
  return out;
}

/** Cosine ranking over in-memory rows (vectors are normalized, so a dot product). Tests and scripts use it. */
export function rankInMemory(vec: number[], rows: PassageRow[], k: number): Match[] {
  return rows
    .map((r) => ({
      id: r.id, sourceId: r.sourceId, title: r.title, href: r.href, heading: r.heading, text: r.text,
      origin: "content" as const, similarity: r.embedding.reduce((s, x, i) => s + x * vec[i], 0),
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, k);
}
