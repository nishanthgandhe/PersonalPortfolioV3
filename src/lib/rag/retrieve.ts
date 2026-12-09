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
  const prev = [...history].reverse().find((t) => t.role === "user" && t.content.trim() !== question.trim());
  return prev ? `${prev.content}\n${question}` : question;
}

export type RetrieveDeps = {
  embed: (q: string) => Promise<number[]>;
  search: (v: number[], k: number) => Promise<Match[]>;
};

export async function retrieve(question: string, history: Turn[], deps: RetrieveDeps) {
  const vec = await deps.embed(retrievalQuery(question, history));
  const found = await deps.search(vec, SEARCH_K);
  const per = new Map<string, number>();
  const matches: Match[] = [];
  for (const m of found) {
    const n = per.get(m.sourceId) ?? 0;
    if (n >= PER_SOURCE) continue;
    per.set(m.sourceId, n + 1);
    matches.push(m);
    if (matches.length === KEEP) break;
  }
  return { matches, confident: (matches[0]?.similarity ?? 0) >= RELEVANCE_THRESHOLD };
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
