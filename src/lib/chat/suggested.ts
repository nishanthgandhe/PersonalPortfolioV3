import { z } from "zod";
import type { DiagramRef, Source } from "./protocol";

export type SuggestedAnswer = { question: string; answer: string; sources: Source[]; diagram?: DiagramRef };

const source = z.object({ id: z.string(), title: z.string(), href: z.string(), passage: z.string() });
const diagram = z.object({ slug: z.string(), title: z.string(), figure: z.string(), date: z.string(), caption: z.string() });
const file = z.object({
  answers: z.array(z.object({ question: z.string().min(1), answer: z.string().min(1), sources: z.array(source), diagram: diagram.optional() })),
});

/** Questions match whatever their case, spacing or closing punctuation. */
export const normalizeQuestion = (q: string) => q.toLowerCase().replace(/[?!.\s]+$/g, "").replace(/\s+/g, " ").trim();

export function loadSuggested(json: unknown): (q: string) => SuggestedAnswer | undefined {
  const parsed = file.safeParse(json);
  const map = new Map((parsed.success ? parsed.data.answers : []).map((a) => [normalizeQuestion(a.question), a]));
  return (q) => map.get(normalizeQuestion(q));
}
