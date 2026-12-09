// Pre-answers the suggested questions so clicking one costs no model call. Run by hand with real keys
// (npm run answers) after content changes; commit the JSON it writes.
import fs from "node:fs";
import path from "node:path";
import { loadLocalEnv } from "../src/lib/server/load-env";
import { createChatDeps } from "../src/lib/chat/deps";
import { wantsDiagram } from "../src/lib/chat/handler";
import type { SuggestedAnswer } from "../src/lib/chat/suggested";
import { getSuggestedQuestions } from "../src/lib/content/load";
import { streamWithFallback } from "../src/lib/llm/chain";
import { buildPrompt } from "../src/lib/llm/prompt";
import { retrieve, toSources } from "../src/lib/rag/retrieve";

const OUT = path.join(process.cwd(), "content/generated/suggested-answers.json");

async function main() {
  loadLocalEnv();
  const deps = createChatDeps();
  if (!deps) {
    console.error("answers: chat not configured (Supabase URL/key and SESSION_SECRET are needed)");
    process.exit(1);
  }
  const answers: SuggestedAnswer[] = [];
  for (const question of getSuggestedQuestions()) {
    const found = await retrieve(question, [], { embed: deps.embed, search: deps.store.search });
    if (!found.confident) {
      console.error(`answers: "${question}" doesn't match the notes well enough. Reword it or add content; nothing written.`);
      process.exit(1);
    }
    const res = await streamWithFallback(deps.chain, buildPrompt({ question, history: [], matches: found.matches }), {
      signal: AbortSignal.timeout(60_000),
    });
    if (!res) {
      console.error(`answers: every model failed on "${question}" (the retrieval-only fallback isn't cached); nothing written.`);
      process.exit(1);
    }
    let answer = "";
    for await (const t of res.tokens) answer += t;
    const diagram = wantsDiagram(question) ? deps.diagramFor(found.matches[0].sourceId) : undefined;
    answers.push({ question, answer: answer.trim(), sources: toSources(found.matches), ...(diagram ? { diagram } : {}) });
    console.log(`answers: ✓ ${question} (${res.provider})`);
  }
  fs.writeFileSync(OUT, JSON.stringify({ answers }, null, 2) + "\n");
  console.log(`answers: wrote ${answers.length} to ${path.relative(process.cwd(), OUT)}. Read them over before committing.`);
}

void main();
