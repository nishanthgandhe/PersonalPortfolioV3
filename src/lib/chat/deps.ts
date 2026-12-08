import "server-only";
import { getProjects } from "@/lib/content/load";
import { embedQuery } from "@/lib/rag/embed";
import { createStore } from "@/lib/rag/store";
import { buildChain } from "@/lib/llm/providers";
import { chatReady, getServerEnv } from "@/lib/server/env";
import type { DiagramRef } from "./protocol";
import { loadSuggested } from "./suggested";
import type { ChatDeps } from "./handler";
import suggestedAnswers from "../../../content/generated/suggested-answers.json";

let memo: ChatDeps | null | undefined;

/** The real dependencies, or null when the chat isn't configured (the UI then shows the resting note). */
export function createChatDeps(): ChatDeps | null {
  if (memo !== undefined) return memo;
  const env = getServerEnv();
  // In production, sessions only come from Turnstile; without its secret, nobody could ever chat.
  if (!chatReady(env) || (process.env.NODE_ENV === "production" && !env.turnstileSecret)) return (memo = null);
  const diagrams = new Map<string, DiagramRef>(
    getProjects().filter((p) => p.diagram).map((p) => [
      `project:${p.slug}`,
      { slug: p.slug, title: p.title, figure: p.diagram!.figure, date: p.date, caption: p.diagram!.caption },
    ]),
  );
  memo = {
    env,
    embed: embedQuery,
    store: createStore(env.supabaseUrl!, env.supabaseServiceKey!),
    chain: buildChain(env),
    suggested: loadSuggested(suggestedAnswers),
    diagramFor: (id) => diagrams.get(id),
    now: Date.now,
  };
  return memo;
}

export function createSessionStore() {
  const env = getServerEnv();
  return { env, store: env.supabaseUrl && env.supabaseServiceKey ? createStore(env.supabaseUrl, env.supabaseServiceKey) : null };
}
