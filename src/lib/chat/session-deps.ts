import "server-only";
import { createStore } from "@/lib/rag/store";
import { getServerEnv } from "@/lib/server/env";

/** The session route only needs the database: it never loads the embedding model. */
export function createSessionStore() {
  const env = getServerEnv();
  return { env, store: env.supabaseUrl && env.supabaseServiceKey ? createStore(env.supabaseUrl, env.supabaseServiceKey) : null };
}
