// Syncs content passages into Supabase. Runs before every build; does real work only on production
// deploys (or with --force). It never fails the build: the pages don't need the database.
import { loadLocalEnv } from "../src/lib/server/load-env";
import { getServerEnv } from "../src/lib/server/env";
import { embedPassages } from "../src/lib/rag/embed";
import { getPassages } from "../src/lib/rag/passages";
import { createStore } from "../src/lib/rag/store";
import { shouldSync, syncContent } from "../src/lib/rag/sync";
import { createOwnerStore } from "../src/lib/owner/store";
import { seedNeverShare } from "../src/lib/owner/seeds";

async function main() {
  loadLocalEnv();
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
  try {
    const n = await seedNeverShare(createOwnerStore(env.supabaseUrl, env.supabaseServiceKey, { timeoutMs: 60_000 }), embedPassages);
    console.log(`sync: never-share seeds ${n}`);
  } catch (e) {
    console.error(`sync: never-share seeding skipped (has migration 0002 been run?)\n  ${(e as Error).message}`);
  }
}

void main();
