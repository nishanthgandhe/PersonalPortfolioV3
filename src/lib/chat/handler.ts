import { CHAT_CONTENT_TYPE, OFFLINE_TEXT, type ChatEvent, type DiagramRef } from "./protocol";
import { FALLBACK_NOTE, NEVER_TEXT, PASSED_TEXT, RATE_LIMIT_TEXT, UNKNOWN_TEXT } from "./copy";
import { smallTalkReply } from "./smalltalk";
import type { SuggestedAnswer } from "./suggested";
import { hashKey, LIMITS, screen } from "@/lib/guard/screen";
import { verifySession } from "@/lib/guard/session";
import { streamWithFallback } from "@/lib/llm/chain";
import { buildPrompt } from "@/lib/llm/prompt";
import type { Provider } from "@/lib/llm/providers";
import type { ForwardResult } from "@/lib/owner/forward";
import { stripMarker } from "@/lib/owner/marker";
import { previousQuestion, retrieve, toSources } from "@/lib/rag/retrieve";
import type { Store } from "@/lib/rag/store";
import type { ServerEnv } from "@/lib/server/env";

export type ChatDeps = {
  env: ServerEnv;
  embed: (q: string) => Promise<number[]>;
  store: Pick<Store, "search" | "bumpUsage">;
  chain: Provider[];
  suggested: (q: string) => SuggestedAnswer | undefined;
  diagramFor: (sourceId: string) => DiagramRef | undefined;
  now: () => number;
  searchTimeoutMs?: number;
  embedTimeoutMs?: number;
  /** The ask-the-owner loop; absent when Discord isn't configured. */
  owner?: {
    isNeverShare(vec: number[]): Promise<boolean>;
    forward(input: { question: string; context: string | null; embedding: number[]; sessionKey: string }): Promise<ForwardResult>;
  };
};

const HAS_WORD = /[\p{L}\p{N}]/u;

const HOW = /\b(how|work|works|architecture|design|built|build)\b/i;
/** Questions about how something works get the project's blueprint alongside the answer. */
export const wantsDiagram = (question: string) => HOW.test(question);
const HEADERS = { "content-type": CHAT_CONTENT_TYPE, "cache-control": "no-store" };

function stream(run: (send: (e: ChatEvent) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: ChatEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        await run(send);
      } catch {
        send({ type: "offline", text: OFFLINE_TEXT });
      }
      send({ type: "done" });
      controller.close();
    },
  });
  return new Response(body, { headers: HEADERS });
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("search timed out")), ms); }),
  ]).finally(() => clearTimeout(timer));
}

/** Slices cached text into word groups so a saved answer still reads as it streams in. */
function slices(text: string): string[] {
  const words = text.split(/(?<=\s)/);
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 4) out.push(words.slice(i, i + 4).join(""));
  return out;
}

export async function handleChat(req: Request, deps: ChatDeps | null): Promise<Response> {
  if (!deps || !deps.env.sessionSecret) return stream(async (send) => send({ type: "offline", text: OFFLINE_TEXT }));
  const secret = deps.env.sessionSecret;

  const screened = screen(req.headers, await req.text());
  if (!screened.ok) return new Response(null, { status: screened.status });
  const session = verifySession(screened.body.sessionToken, secret, deps.now());
  if (!session) return Response.json({ error: "session" }, { status: 401, headers: { "cache-control": "no-store" } });

  const messages = screened.body.messages;
  const question = messages[messages.length - 1].content;
  const history = messages.slice(0, -1);

  return stream(async (send) => {
    const { store } = deps;
    const allowed =
      (await store.bumpUsage(`s:${session.sid}`, 3600, LIMITS.sessionPerHour)) &&
      (await store.bumpUsage(`i:${hashKey(screened.ip, secret)}`, 3600, LIMITS.ipPerHour)) &&
      (await store.bumpUsage(`d:${session.sid}:${hashKey(question.toLowerCase(), secret)}`, LIMITS.duplicateWindowSec, 1));
    if (!allowed) return send({ type: "error", text: RATE_LIMIT_TEXT });

    const chit = smallTalkReply(question);
    if (chit) {
      for (const text of slices(chit)) send({ type: "token", text });
      return;
    }

    const cached = deps.suggested(question);
    if (cached) {
      send({ type: "retrieval", sources: cached.sources });
      if (cached.diagram) send({ type: "diagram", diagram: cached.diagram });
      for (const text of slices(cached.answer)) send({ type: "token", text });
      return;
    }

    // Nothing to search for: no model call, nothing worth passing on.
    if (!HAS_WORD.test(question)) return send({ type: "unknown", text: UNKNOWN_TEXT });

    let found: Awaited<ReturnType<typeof retrieve>>;
    try {
      // The first question on a cold instance loads the model (several seconds), so it gets its own, longer budget.
      found = await retrieve(question, history, {
        embed: (q) => withTimeout(deps.embed(q), deps.embedTimeoutMs ?? 20_000),
        search: (vec, k) => withTimeout(store.search(vec, k), deps.searchTimeoutMs ?? 5000),
      });
    } catch {
      return send({ type: "offline", text: OFFLINE_TEXT });
    }

    // Topics he chose not to share: the plain "I don't know", no model, no ping.
    if (deps.owner && (await deps.owner.isNeverShare(found.questionVec).catch(() => false))) {
      for (const text of slices(NEVER_TEXT)) send({ type: "token", text });
      return;
    }

    // Below the relevance floor the model still sees the question (it may be about Nishanth and worth
    // passing on), but no sources or diagram are shown for matches that weak.
    const sources = found.confident ? toSources(found.matches) : [];
    if (found.confident) {
      send({ type: "retrieval", sources });
      const diagram = wantsDiagram(question) ? deps.diagramFor(found.matches[0].sourceId) : undefined;
      if (diagram) send({ type: "diagram", diagram });
    }
    const noModel = () => (found.confident ? send({ type: "fallback", sources, note: FALLBACK_NOTE }) : send({ type: "unknown", text: UNKNOWN_TEXT }));

    if (!(await store.bumpUsage("llm:day", 86400, LIMITS.llmPerDay))) return noModel();
    const answer = await streamWithFallback(deps.chain, buildPrompt({ question, history, matches: found.matches }), { signal: req.signal });
    if (!answer) return noModel();
    const filtered = stripMarker(answer.tokens);
    for await (const text of filtered.tokens) send({ type: "token", text });

    if (filtered.marked() && deps.owner) {
      const result = await deps.owner
        .forward({
          question,
          context: previousQuestion(question, history),
          embedding: found.questionVec,
          sessionKey: hashKey(session.sid, secret),
        })
        .catch((e: Error) => { console.error("owner: forward failed:", e.message); return "dropped" as const; });
      if (result !== "dropped") send({ type: "token", text: `\n\n${PASSED_TEXT}` });
    }
  });
}
