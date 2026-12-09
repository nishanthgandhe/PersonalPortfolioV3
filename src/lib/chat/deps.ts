import "server-only";
import { after } from "next/server";
import { forwardQuestion } from "@/lib/owner/forward";
import { getOwnerLoop } from "@/lib/owner/deps";
import { NEVER_SHARE_THRESHOLD } from "@/lib/owner/thresholds";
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

/** Runs work after the response; if there's no request scope to attach to, runs it now. */
function defer(work: () => Promise<void>) {
  try {
    after(work);
  } catch {
    void work().catch((e: Error) => console.error("owner: deferred work failed:", e.message));
  }
}

function ownerFor(): ChatDeps["owner"] {
  const loop = getOwnerLoop();
  if (!loop) return undefined;
  return {
    isNeverShare: async (vec) => (await loop.store.neverShareScore(vec)) >= NEVER_SHARE_THRESHOLD,
    forward: (input) => forwardQuestion(input, { store: loop.store, discord: loop.discord, defer }),
  };
}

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
    owner: ownerFor(),
  };
  return memo;
}
