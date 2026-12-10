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
/** Nishanth's own answers ride on top of the six, so they never push out what the question found. */
const LEARNED_MAX = 2;
/** Extra passages about what his answer mentions (a project, a job), one per source: named ones first, at most EXPAND_MAX. */
const EXPAND = 4;
const EXPAND_MAX = 6;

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

/**
 * Nishanth's notes are written as "I" and "my". A question that names him ("What does Nishanth do for fun?")
 * matches them worse than "What do you do for fun?", and drifts toward passages that say "Nishanth" a lot
 * (the NishanthLM write-up). So the search reads his name as "you". Only the search; the AI sees the question as asked.
 */
export function asSearchedFor(question: string): string {
  const name = String.raw`Nishanth(?: Gandhe)?`;
  // Keep a capital at the start of a sentence ("Is Nishanth…" → "Are you…").
  const to = (word: string) => (m: string) => (/^[A-Z]/.test(m) && !/^Nishanth/.test(m) ? word[0].toUpperCase() + word.slice(1) : word);
  return question
    .replace(new RegExp(String.raw`\b${name}'s\b`, "gi"), to("your"))
    .replace(new RegExp(String.raw`\bis ${name}\b(?!LM)`, "gi"), to("are you"))
    .replace(new RegExp(String.raw`\bdoes ${name}\b(?!LM)`, "gi"), to("do you"))
    .replace(new RegExp(String.raw`\b${name}\b(?!LM)`, "gi"), to("you"));
}

export async function retrieve(question: string, history: Turn[], deps: RetrieveDeps) {
  question = asSearchedFor(question);
  history = history.map((t) => (t.role === "user" ? { ...t, content: asSearchedFor(t.content) } : t));
  const joined = retrievalQuery(question, history);
  const questionVec = await deps.embed(question);
  const own = await deps.search(questionVec, SEARCH_K);
  const found = joined === question ? own : mergeBest(own, (await deps.search(await deps.embed(joined), SEARCH_K))
    .map((m) => ({ ...m, similarity: m.similarity - FOLLOWUP_PENALTY })));
  const per = new Map<string, number>();
  const matches: Match[] = [];
  let content = 0;
  let learned = 0;
  for (const [rank, m] of found.entries()) {
    const n = per.get(m.sourceId) ?? 0;
    if (n >= PER_SOURCE) continue;
    // His answer has to rank among the top six on its own; it just doesn't take one of the six places.
    if (m.origin === "learned" ? learned >= LEARNED_MAX || rank >= KEEP : content >= KEEP) continue;
    per.set(m.sourceId, n + 1);
    matches.push(m);
    if (m.origin === "learned") learned++;
    else content++;
  }
  const answer = matches.find((m) => m.origin === "learned");
  if (answer) matches.push(...(await expandOn(answer, matches, deps)));
  return { matches, confident: (matches[0]?.similarity ?? 0) >= RELEVANCE_THRESHOLD, questionVec };
}

/**
 * When one of Nishanth's own answers matches, search with his answer's words too, so the model also sees
 * the notes for what he mentions (the UniSim project, his internships) and can expand on them. A list of
 * names blurs together in one embedding, so projects and jobs his answer names come first; the closest
 * other matches fill any room left. New sources only, one passage each, never scored above his answer.
 */
async function expandOn(answer: Match, have: Match[], deps: RetrieveDeps): Promise<Match[]> {
  const marker = "Nishanth's answer: ";
  const words = answer.text.includes(marker) ? answer.text.slice(answer.text.indexOf(marker) + marker.length) : answer.text;
  const said = new Set(tokens(words));
  const sources = new Set(have.map((m) => m.sourceId));
  const named: Match[] = [];
  const rest: Match[] = [];
  for (const m of await deps.search(await deps.embed(words), SEARCH_K * 2)) {
    if (m.origin === "learned" || sources.has(m.sourceId)) continue;
    sources.add(m.sourceId);
    const name = nameTokens(m);
    (name.length > 0 && name.every((t) => said.has(t)) ? named : rest).push({ ...m, similarity: Math.min(m.similarity, answer.similarity) });
  }
  return [...named.slice(0, EXPAND_MAX), ...rest.slice(0, Math.max(0, EXPAND - named.length))];
}

const GENERIC = new Set(["the", "a", "an", "and", "of", "by", "for", "server", "website", "app", "technology", "technologies", "team", "research"]);

function tokens(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9&]+/).filter((t) => t.length > 0);
}

/** The distinctive words of a project's or job's name ("Capital One", "UniSim MCP"); notes have none. */
function nameTokens(m: Match): string[] {
  if (m.sourceId.startsWith("job:")) return tokens(m.title.slice(m.title.lastIndexOf(",") + 1)).filter((t) => !GENERIC.has(t));
  if (m.sourceId.startsWith("project:")) return tokens(m.title).filter((t) => !GENERIC.has(t));
  return [];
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
      origin: r.sourceId.startsWith("learned:") ? ("learned" as const) : ("content" as const), similarity: r.embedding.reduce((s, x, i) => s + x * vec[i], 0),
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, k);
}
