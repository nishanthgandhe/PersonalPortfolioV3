import { createStore } from "@/lib/rag/store";
import { postAlert } from "@/lib/server/alert";
import { getServerEnv } from "@/lib/server/env";
import { handleKeepalive } from "@/lib/server/keepalive";
import { getOwnerLoop } from "@/lib/owner/deps";
import { sendWaiting } from "@/lib/owner/forward";

// Called once a day by the Vercel cron in vercel.json, which sends Authorization: Bearer $CRON_SECRET.
export async function GET(req: Request) {
  const env = getServerEnv();
  const store = env.supabaseUrl && env.supabaseServiceKey ? createStore(env.supabaseUrl, env.supabaseServiceKey) : null;
  const loop = getOwnerLoop();
  return handleKeepalive(req, {
    env,
    store,
    alert: (text) => postAlert(env.alertWebhookUrl, text),
    catchUp: loop ? () => sendWaiting({ store: loop.store, discord: loop.discord }) : undefined,
  });
}
