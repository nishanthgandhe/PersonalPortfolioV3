// Syncs content passages into Supabase. Runs before every build; does real work only on production
// deploys (or with --force). It never fails the build: the pages don't need the database.
import fs from "node:fs";
import { getServerEnv } from "../src/lib/server/env";
import { embedPassages } from "../src/lib/rag/embed";
import { getPassages } from "../src/lib/rag/passages";
import { createStore } from "../src/lib/rag/store";
import { shouldSync, syncContent } from "../src/lib/rag/sync";

async function main() {
  if (fs.existsSync(".env.local") && !process.env.VERCEL) process.loadEnvFile(".env.local");
  if (!shouldSync(process.env, process.argv.slice(2))) {
    console.log("sync: skipped (not a production deploy)");
    return;
  }
  const env = getServerEnv();
  if (!env.supabaseUrl || !env.supabaseServiceKey) {
    console.log("sync: skipped (Supabase not configured)");
    return;
  }
  try {
    const res = await syncContent(createStore(env.supabaseUrl, env.supabaseServiceKey, { timeoutMs: 60_000 }), getPassages(), embedPassages);
    console.log(`sync: upserted ${res.upserted}, removed ${res.removed}, unchanged ${res.unchanged}`);
  } catch (e) {
    console.error(`sync: FAILED — the chat will be offline until the next deploy\n  ${(e as Error).message}`);
  }
}

void main();
